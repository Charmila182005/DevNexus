const dns = require("node:dns").promises
const net = require("node:net")

const DNS_TIMEOUT_MS = 5000
const BLOCKED_HOST_SUFFIXES = [
  ".localhost",
  ".local",
  ".invalid",
  ".test",
  ".example",
  ".internal",
  ".corp",
  ".home",
  ".arpa",
]

function guardError(code) {
  const error = new Error(code)
  error.code = code
  return error
}

function isPublicIpv4(address) {
  const octets = address.split(".").map(Number)
  if (octets.length !== 4 || octets.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return false
  }
  const [a, b] = octets

  return !(
    a === 0 ||
    a === 10 ||
    a === 100 && b >= 64 && b <= 127 ||
    a === 127 ||
    a === 169 && b === 254 ||
    a === 172 && b >= 16 && b <= 31 ||
    a === 192 && b === 0 ||
    a === 192 && b === 168 ||
    a === 192 && b === 88 && octets[2] === 99 ||
    a === 198 && (b === 18 || b === 19 || b === 51 && octets[2] === 100) ||
    a === 203 && b === 0 && octets[2] === 113 ||
    a >= 224
  )
}

function normalizeIpv6(address) {
  const lower = address.toLowerCase().split("%")[0]
  if (lower.startsWith("::ffff:")) {
    const mapped = lower.slice(7)
    if (net.isIPv4(mapped)) return { mappedIpv4: mapped }
  }
  return { value: lower }
}

function isPublicIpv6(address) {
  const normalized = normalizeIpv6(address)
  if (normalized.mappedIpv4) return isPublicIpv4(normalized.mappedIpv4)

  const value = normalized.value
  if (
    value === "::" ||
    value === "::1" ||
    value.startsWith("fc") ||
    value.startsWith("fd") ||
    /^fe[89ab]/.test(value) ||
    value.startsWith("ff") ||
    value.startsWith("2001:db8:") ||
    value.startsWith("2001:10:") ||
    value.startsWith("2001:20:") ||
    value.startsWith("2002:") ||
    value.startsWith("3fff:")
  ) {
    return false
  }

  if (value.startsWith("2001:")) {
    const secondHextet = Number.parseInt(value.split(":")[1] || "0", 16)
    if (secondHextet <= 0x01ff) return false
  }

  return value.startsWith("2") || value.startsWith("3")
}

function isPublicAddress(address) {
  const family = net.isIP(address)
  if (family === 4) return isPublicIpv4(address)
  if (family === 6) return isPublicIpv6(address)
  return false
}

function validateUrl(input) {
  if (typeof input !== "string" || !input.trim()) {
    throw new Error("URL is required.")
  }

  let url
  try {
    url = new URL(input)
  } catch {
    throw new Error("URL is invalid.")
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Only HTTP and HTTPS URLs are allowed.")
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error("URL credentials, query strings, and fragments are not allowed.")
  }
  if (url.port && url.port !== (url.protocol === "https:" ? "443" : "80")) {
    throw new Error("Only default HTTP and HTTPS ports are allowed.")
  }

  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "")
  if (!hostname || hostname.endsWith(".") || hostname === "localhost" ||
      BLOCKED_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix))) {
    throw new Error("Internal or reserved hostnames are not allowed.")
  }

  const family = net.isIP(hostname)
  if (family && !isPublicAddress(hostname)) {
    throw new Error("Private or reserved IP addresses are not allowed.")
  }
  if (!family && !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))*$/i.test(hostname)) {
    throw new Error("Hostname is invalid.")
  }

  return { url, hostname, family }
}

function withTimeout(promise, timeoutMs) {
  let timer
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("DNS lookup timed out.")), timeoutMs)
      timer.unref?.()
    }),
  ]).finally(() => clearTimeout(timer))
}

async function resolvePublicAddresses(hostname, family, resolver = dns.lookup, timeoutMs = DNS_TIMEOUT_MS) {
  if (family) return [{ address: hostname, family }]

  let answers
  try {
    answers = await withTimeout(
      resolver(hostname, { all: true, verbatim: true }),
      Math.max(1, Math.min(DNS_TIMEOUT_MS, timeoutMs))
    )
  } catch {
    throw guardError("ERR_DNS_FAILURE")
  }
  if (!answers.length) {
    throw guardError("ERR_DNS_FAILURE")
  }
  if (answers.some(({ address }) => !isPublicAddress(address))) {
    throw guardError("ERR_DESTINATION_BLOCKED")
  }

  return answers
}

async function validateAndResolve(input, timeoutMs = DNS_TIMEOUT_MS) {
  const parsed = validateUrl(input)
  const addresses = await resolvePublicAddresses(parsed.hostname, parsed.family, dns.lookup, timeoutMs)
  return { ...parsed, addresses }
}

function isSafeUrl(input) {
  try {
    const { url, hostname, family } = validateUrl(input)
    return { safe: true, reason: "URL format is allowed.", url, hostname, family }
  } catch {
    return { safe: false, reason: "URL is invalid or targets a restricted destination." }
  }
}

module.exports = {
  DNS_TIMEOUT_MS,
  isPublicAddress,
  isSafeUrl,
  validateAndResolve,
  validateUrl,
  resolvePublicAddresses,
}
