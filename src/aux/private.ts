// "Private" here means "not globally reachable": the ranges and names that IANA's
// special-purpose registries mark as such, plus the documentation ranges that threat
// reports commonly use as placeholders. Names that resolve on the internet (e.g.
// example.com) are not private even if they are reserved.
//
// - https://www.iana.org/assignments/iana-ipv4-special-registry/
// - https://www.iana.org/assignments/iana-ipv6-special-registry/
// - https://www.iana.org/assignments/special-use-domain-names/

type CIDR = [network: bigint, prefixLength: number]

// Built on first use
let ipv4CIDRs: [network: number, mask: number][] | undefined
let ipv6CIDRs: CIDR[] | undefined
let privateDomains: string[] | undefined

function getIPv4CIDRs(): [number, number][] {
  return (ipv4CIDRs ??= [
    '0.0.0.0/8', // "this" network
    '10.0.0.0/8', // private-use
    '100.64.0.0/10', // shared address space (CGNAT)
    '127.0.0.0/8', // loopback
    '169.254.0.0/16', // link-local
    '172.16.0.0/12', // private-use
    '192.0.0.0/24', // IETF protocol assignments
    '192.0.2.0/24', // documentation (TEST-NET-1)
    '192.168.0.0/16', // private-use
    '198.18.0.0/15', // benchmarking
    '198.51.100.0/24', // documentation (TEST-NET-2)
    '203.0.113.0/24', // documentation (TEST-NET-3)
    '224.0.0.0/4', // multicast
    '240.0.0.0/4', // reserved (incl. limited broadcast)
  ].map((cidr) => {
    const [network, length] = cidr.split('/')
    const mask = Number(length) === 0 ? 0 : (~0 << (32 - Number(length))) >>> 0
    return [((parseIPv4(network) as number) & mask) >>> 0, mask]
  }))
}

function getIPv6CIDRs(): CIDR[] {
  return (ipv6CIDRs ??= [
    '::/128', // unspecified
    '::1/128', // loopback
    '64:ff9b:1::/48', // IPv4-IPv6 translation (local-use)
    '100::/64', // discard-only
    '2001:2::/48', // benchmarking
    '2001:db8::/32', // documentation
    '3fff::/20', // documentation
    '5f00::/16', // segment routing (SRv6) SIDs
    'fc00::/7', // unique-local
    'fe80::/10', // link-local
    'fec0::/10', // site-local (deprecated)
    'ff00::/8', // multicast
  ].map((cidr) => {
    const [network, length] = cidr.split('/')
    return [parseIPv6(network) as bigint, Number(length)]
  }))
}

function getPrivateDomains(): string[] {
  // Each entry matches itself and its subdomains.
  // NOTE: .onion is special-use but intentionally excluded: onion services are real infrastructure.
  return (privateDomains ??= [
    'localhost', // RFC 6761
    'local', // RFC 6762 (mDNS)
    'test', // RFC 6761
    'invalid', // RFC 6761
    'example', // RFC 6761
    'internal', // ICANN reserved for private use
    'home.arpa', // RFC 8375
    'in-addr.arpa', // reverse DNS
    'ip6.arpa', // reverse DNS
  ])
}

/**
 * Parse a dotted-decimal IPv4 into an unsigned 32-bit integer
 */
function parseIPv4(s: string): number | null {
  const octets = s.split('.')
  if (octets.length !== 4) {
    return null
  }

  let value = 0
  for (const octet of octets) {
    if (!/^\d{1,3}$/.test(octet) || Number(octet) > 255) {
      return null
    }
    value = value * 256 + Number(octet)
  }
  return value
}

/**
 * Parse an IPv6 (with optional embedded IPv4 and zone ID) into a 128-bit integer
 */
function parseIPv6(s: string): bigint | null {
  const address = s.split('%')[0]

  const halves = address.split('::')
  if (halves.length > 2) {
    return null
  }

  const toGroups = (half: string): string[] | null => {
    if (half === '') {
      return []
    }

    const groups = half.split(':')
    const last = groups[groups.length - 1]
    if (last.includes('.')) {
      const v4 = parseIPv4(last)
      if (v4 === null) {
        return null
      }
      groups.splice(-1, 1, (v4 >>> 16).toString(16), (v4 & 0xffff).toString(16))
    }
    return groups.every((group) => /^[\da-f]{1,4}$/i.test(group)) ? groups : null
  }

  const head = toGroups(halves[0])
  const tail = halves.length === 2 ? toGroups(halves[1]) : []
  if (head === null || tail === null) {
    return null
  }

  const missing = 8 - head.length - tail.length
  if (halves.length === 2 ? missing < 1 : missing !== 0) {
    return null
  }

  return [...head, ...Array<string>(missing).fill('0'), ...tail].reduce(
    (acc, group) => (acc << 16n) | BigInt(parseInt(group, 16)),
    0n,
  )
}

/**
 * Check whether a string is a private (not globally reachable) IPv4 or not
 *
 * @param {string} s A string
 * @returns {boolean} true if a string is a private IPv4
 */
export function isPrivateIPv4(s: string): boolean {
  const value = parseIPv4(s)
  if (value === null) {
    return false
  }
  return getIPv4CIDRs().some(([network, mask]) => (value & mask) >>> 0 === network)
}

/**
 * Check whether a string is a private (not globally reachable) IPv6 or not
 *
 * @param {string} s A string
 * @returns {boolean} true if a string is a private IPv6
 */
export function isPrivateIPv6(s: string): boolean {
  const value = parseIPv6(s)
  if (value === null) {
    return false
  }

  // IPv4-mapped (::ffff:0:0/96): defer to the embedded IPv4
  if (value >> 32n === 0xffffn) {
    const v4 = Number(value & 0xffffffffn)
    return isPrivateIPv4([v4 >>> 24, (v4 >>> 16) & 255, (v4 >>> 8) & 255, v4 & 255].join('.'))
  }

  return getIPv6CIDRs().some(([network, length]) => {
    const shift = BigInt(128 - length)
    return value >> shift === network >> shift
  })
}

/**
 * Check whether a string is a private (special-use / not globally resolvable) domain or not
 *
 * @param {string} s A string
 * @returns {boolean} true if a string is a private domain
 */
export function isPrivateDomain(s: string): boolean {
  const domain = s.toLowerCase().replace(/\.$/, '')
  return getPrivateDomains().some((name) => domain === name || domain.endsWith(`.${name}`))
}

function isPrivateHost(host: string): boolean {
  if (host.startsWith('[') && host.endsWith(']')) {
    return isPrivateIPv6(host.slice(1, -1))
  }
  return parseIPv4(host) !== null ? isPrivateIPv4(host) : isPrivateDomain(host)
}

/**
 * Check whether a string is a URL whose host is private or not
 *
 * @param {string} s A string
 * @returns {boolean} true if a string is a URL with a private host
 */
export function isPrivateURL(s: string): boolean {
  let hostname: string
  try {
    hostname = new URL(s).hostname
  } catch {
    // Keep what can't be parsed rather than dropping it silently
    return false
  }
  return isPrivateHost(hostname)
}

/**
 * Check whether a string is an email whose domain is private or not
 *
 * @param {string} s A string
 * @returns {boolean} true if a string is an email with a private domain
 */
export function isPrivateEmail(s: string): boolean {
  const index = s.lastIndexOf('@')
  return index !== -1 && isPrivateHost(s.slice(index + 1))
}
