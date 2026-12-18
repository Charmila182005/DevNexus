const test = require("node:test")
const assert = require("node:assert/strict")
const ssrfGuard = require("../src/utils/ssrfGuard")
const {
  classifyNetworkError,
  MAX_REDIRECTS,
  MAX_RESPONSE_BYTES,
  MANUAL_COOLDOWN_MS,
  validateRedirectTarget,
} = require("../src/services/apiMonitor")

test("rejects unsafe schemes, credentials, query strings, and non-default ports", () => {
  for (const url of [
    "file:///etc/passwd",
    "ftp://example.com/resource",
    "https://user:pass@example.com/",
    "https://example.com/path?token=secret",
    "https://example.com/path#fragment",
    "https://example.com:8443/",
  ]) {
    assert.throws(() => ssrfGuard.validateUrl(url))
  }
})

test("blocks localhost, private, loopback, link-local, reserved, and mapped IP ranges", () => {
  for (const address of [
    "127.0.0.1",
    "10.0.0.1",
    "172.16.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "0.0.0.0",
    "224.0.0.1",
    "100.64.0.1",
    "::1",
    "fc00::1",
    "fe80::1",
    "::ffff:7f00:1",
    "2001:db8::1",
    "2002::1",
  ]) {
    assert.equal(ssrfGuard.isPublicAddress(address), false, `${address} should be rejected`)
  }
  assert.throws(() => ssrfGuard.validateUrl("http://localhost/"))
  assert.throws(() => ssrfGuard.validateUrl("http://metadata.google.internal/"))
  assert.throws(() => ssrfGuard.validateUrl("http://127.1/"))
})

test("allows public addresses and blocks a mixed public/private DNS answer set", async () => {
  assert.equal(ssrfGuard.isPublicAddress("8.8.8.8"), true)
  assert.equal(ssrfGuard.isPublicAddress("2606:4700:4700::1111"), true)

  const safeResolver = async () => [{ address: "8.8.8.8", family: 4 }]
  assert.deepEqual(
    await ssrfGuard.resolvePublicAddresses("example.com", 0, safeResolver),
    [{ address: "8.8.8.8", family: 4 }]
  )

  const mixedResolver = async () => [
    { address: "8.8.8.8", family: 4 },
    { address: "10.0.0.1", family: 4 },
  ]
  await assert.rejects(
    ssrfGuard.resolvePublicAddresses("example.com", 0, mixedResolver),
    { code: "ERR_DESTINATION_BLOCKED" }
  )
})

test("revalidates redirect destinations and blocks redirects to private hosts or downgraded HTTP", () => {
  assert.throws(() => validateRedirectTarget("https://public.example/", "http://127.0.0.1/"), {
    code: "ERR_REDIRECT_BLOCKED",
  })
  assert.throws(() => validateRedirectTarget("https://public.example/", "http://169.254.169.254/"), {
    code: "ERR_REDIRECT_BLOCKED",
  })
  assert.throws(() => validateRedirectTarget("https://public.example/", "file:///etc/passwd"), {
    code: "ERR_REDIRECT_BLOCKED",
  })
  assert.equal(
    validateRedirectTarget("https://public.example.com/path", "/health").href,
    "https://public.example.com/health"
  )
})

test("monitoring limits are bounded and failure categories do not expose raw error text", () => {
  assert.equal(MAX_REDIRECTS, 3)
  assert.equal(MAX_RESPONSE_BYTES, 64 * 1024)
  assert.equal(MANUAL_COOLDOWN_MS, 60 * 1000)
  assert.equal(classifyNetworkError(new Error("secret-bearing raw failure")), "connection_failure")
})
