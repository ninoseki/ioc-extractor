import {
  extractDomain,
  extractDomains,
  extractEmails,
  extractIPv4,
  extractIPv4s,
  extractIPv6,
  extractIPv6s,
  extractURL,
  extractURLs,
} from '@/aux/extractors'
import {
  isPrivateDomain,
  isPrivateEmail,
  isPrivateIPv4,
  isPrivateIPv6,
  isPrivateURL,
} from '@/aux/private'
import { extractIOC, partialExtractIOC } from '@/index'

describe('isPrivateIPv4', () => {
  test.each([
    ['0.0.0.0', true],
    ['10.0.0.1', true],
    ['100.63.255.255', false],
    ['100.64.0.0', true],
    ['100.127.255.255', true],
    ['100.128.0.0', false],
    ['127.0.0.1', true],
    ['169.254.1.1', true],
    ['172.15.255.255', false],
    ['172.16.0.0', true],
    ['172.31.255.255', true],
    ['172.32.0.0', false],
    ['192.0.0.1', true],
    ['192.0.2.1', true],
    ['192.168.1.1', true],
    ['198.18.0.1', true],
    ['198.51.100.1', true],
    ['203.0.113.1', true],
    ['224.0.0.1', true],
    ['255.255.255.255', true],
    ['1.1.1.1', false],
    ['8.8.8.8', false],
    ['223.255.255.255', false],
    // not an IPv4
    ['foo', false],
    ['1.2.3', false],
    ['256.0.0.1', false],
  ])('.isPrivateIPv4(%s)', (value, expected) => {
    expect(isPrivateIPv4(value)).toBe(expected)
  })
})

describe('isPrivateIPv6', () => {
  test.each([
    ['::', true],
    ['::1', true],
    ['::2', false],
    ['::ffff:10.0.0.1', true],
    ['::ffff:8.8.8.8', false],
    ['::ffff:a00:1', true],
    ['64:ff9b::808:808', false],
    ['64:ff9b:1::1', true],
    ['100::1', true],
    ['2001:db8::1', true],
    ['2001:db9::1', false],
    ['3fff::1', true],
    ['fc00::1', true],
    ['fd12:3456:789a::1', true],
    ['fe80::1', true],
    ['fe80::1%eth0', true],
    ['FE80::1', true],
    ['ff02::1', true],
    ['2606:4700:4700::1111', false],
    ['2001:4860:4860::8888', false],
    ['2001:4860:4860:0:0:0:0:8888', false],
    // not an IPv6
    ['foo', false],
    ['1::2::3', false],
    ['1:2:3:4:5:6:7:8:9', false],
  ])('.isPrivateIPv6(%s)', (value, expected) => {
    expect(isPrivateIPv6(value)).toBe(expected)
  })
})

describe('isPrivateDomain', () => {
  test.each([
    ['localhost', true],
    ['foo.localhost', true],
    ['printer.local', true],
    ['foo.test', true],
    ['foo.invalid', true],
    ['foo.example', true],
    ['example.com', false],
    ['foo.LOCALHOST.', true],
    ['example.net', false],
    ['example.org', false],
    ['corp.internal', true],
    ['router.home.arpa', true],
    ['1.0.0.127.in-addr.arpa', true],
    ['google.com', false],
    ['notexample.com', false],
    ['example.co.jp', false],
    ['localhost.com', false],
    // onion services are real infrastructure
    ['duckduckgogg42xjoc72x3sjasowoarfbgcmvfimaftt6twagswzczad.onion', false],
  ])('.isPrivateDomain(%s)', (value, expected) => {
    expect(isPrivateDomain(value)).toBe(expected)
  })
})

describe('isPrivateURL', () => {
  test.each([
    ['http://localhost:8080/foo', true],
    ['http://127.0.0.1/', true],
    ['https://user:pass@10.0.0.1:443/path', true],
    ['https://www.example.com/path', false],
    ['https://[::1]/', true],
    ['https://8.8.8.8/', false],
    ['https://google.com/', false],
    ['not a url', false],
  ])('.isPrivateURL(%s)', (value, expected) => {
    expect(isPrivateURL(value)).toBe(expected)
  })
})

describe('isPrivateEmail', () => {
  test.each([
    ['root@localhost', true],
    ['foo@example.com', false],
    ['foo@corp.internal', true],
    ['foo@router.home.arpa', true],
    ['foo@google.com', false],
    ['foo', false],
  ])('.isPrivateEmail(%s)', (value, expected) => {
    expect(isPrivateEmail(value)).toBe(expected)
  })
})

describe('excludePrivate', () => {
  const input =
    '10.0.0.1 8.8.8.8 127.0.0.1 1.1.1.1 ' +
    'fe80::1 2001:db8::1 2606:4700:4700::1111 ' +
    'example.com google.com foo.in-addr.arpa router.home.arpa ' +
    'http://localhost/a http://192.168.1.1/b https://github.com/c ' +
    'foo@example.com bar@github.com root@printer.home.arpa'

  it('should keep private values by default', () => {
    expect(extractIPv4s(input)).toEqual([
      '1.1.1.1',
      '10.0.0.1',
      '127.0.0.1',
      '192.168.1.1',
      '8.8.8.8',
    ])
  })

  it('should exclude private values from the plural extractors', () => {
    const options = { sort: true, strict: true, excludePrivate: true }
    expect(extractIPv4s(input, options)).toEqual(['1.1.1.1', '8.8.8.8'])
    expect(extractIPv6s(input, options)).toEqual(['2606:4700:4700::1111'])
    expect(extractDomains(input, options)).toEqual(['example.com', 'github.com', 'google.com'])
    expect(extractURLs(input, options)).toEqual(['https://github.com/c'])
    expect(extractEmails(input, options)).toEqual(['bar@github.com', 'foo@example.com'])
  })

  it('should skip private values in the singular extractors', () => {
    const options = { excludePrivate: true }
    expect(extractIPv4('10.0.0.1 8.8.8.8', options)).toBe('8.8.8.8')
    expect(extractIPv4('10.0.0.1 127.0.0.1', options)).toBeNull()
    expect(extractIPv6('fe80::1 2606:4700:4700::1111', options)).toBe('2606:4700:4700::1111')
    expect(extractDomain('foo.in-addr.arpa google.com', options)).toBe('google.com')
    expect(extractURL('http://localhost/ https://github.com/', options)).toBe('https://github.com/')
    expect(extractIPv4('10.0.0.1 8.8.8.8')).toBe('10.0.0.1')
  })

  it('should work with extractIOC and partialExtractIOC', () => {
    const options = { strict: true, refang: true, sort: true, excludePrivate: true }
    const ioc = extractIOC(
      '10[.]0[.]0[.]1 8[.]8[.]8[.]8 router[.]home[.]arpa example[.]com',
      options,
    )
    expect(ioc.ipv4s).toEqual(['8.8.8.8'])
    expect(ioc.domains).toEqual(['example.com'])
    expect(partialExtractIOC('10.0.0.1 8.8.8.8', ['ipv4s'], options)).toEqual({
      ipv4s: ['8.8.8.8'],
    })
  })
})
