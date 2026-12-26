# IoC extractor

[![npm version](https://badge.fury.io/js/ioc-extractor.svg)](https://badge.fury.io/js/ioc-extractor)
![Node.js CI](https://github.com/ninoseki/ioc-extractor/workflows/Node.js%20CI/badge.svg)
[![CodeFactor](https://www.codefactor.io/repository/github/ninoseki/ioc-extractor/badge)](https://www.codefactor.io/repository/github/ninoseki/ioc-extractor)
[![Coverage Status](https://coveralls.io/repos/github/ninoseki/ioc-extractor/badge.svg)](https://coveralls.io/github/ninoseki/ioc-extractor)
[![Documentation](https://img.shields.io/badge/docs-latest-brightgreen.svg)](https://ninoseki.github.io/ioc-extractor/)

IoC extractor is an npm package for extracting common [IoC (Indicator of Compromise)](https://en.wikipedia.org/wiki/Indicator_of_compromise) from a block of text.

**Note**: the package is highly influenced by [cacador](https://github.com/sroberts/cacador).

## Installation

```sh
npm install -g ioc-extractor
# or if you want to use ioc-extractor as a library in your JS/TS project
npm install ioc-extractor
```

## Usage

### As a CLI

```bash
$ ioc-extractor --help
Usage: ioc-extractor [options]

Options:
  --no-strict            Disable strict option
  --no-refang            Disable refang option
  --no-sort              Disable sort option
  -p, --punycode         Enable punycode option
  --exclude-private      Exclude private IPs, domains, emails and URLs
  -o, --only <types...>  Show only specific IoC types
  -h, --help             display help for command
```

```bash
$ echo "1.1.1.1 8.8.8.8 example.com" | ioc-extractor | jq
{
  "asns": [],
  "btcs": [],
  "cves": [],
  "domains": [
    "example.com"
  ],
  "emails": [],
  "eths": [],
  "gaPubIDs": [],
  "gaTrackIDs": [],
  "ipv4s": [
    "1.1.1.1",
    "8.8.8.8"
  ],
  "ipv6s": [],
  "macAddresses": [],
  "md5s": [],
  "sha1s": [],
  "sha256s": [],
  "sha512s": [],
  "ssdeeps": [],
  "urls": [],
  "xmrs": []
}

$ echo "1.1.1.1 8.8.8.8" | ioc-extractor --only ipv4s | jq
{
  "ipv4s": [
    "1.1.1.1",
    "8.8.8.8"
  ]
}
```

### As a Library

```ts
import { extractIOC } from 'ioc-extractor'

const input = '1.1.1[.]1 google(.)com f6f8179ac71eaabff12b8c024342109b'
const ioc = extractIOC(input)
console.log(ioc.md5s)
// => ['f6f8179ac71eaabff12b8c024342109b']
console.log(ioc.ipv4s)
// => ['1.1.1.1']
console.log(ioc.domains)
// => ['google.com']
```

`extractIOC` takes the following options:

- [excludePrivate](#excludeprivate)
- [punycode](#punycode)
- [refang](#refang)
- [sort](#sort)
- [strict](#strict)

If you want to extract a specific type of IoC, you can use an extract function by IoC type.

```ts
import { refang, extractDomains, extractIPv4s, extractMD5s } from 'ioc-extractor'

const input = '1.1.1[.]1 google(.)com f6f8179ac71eaabff12b8c024342109b'
const refanged = refang(input)
// => 1.1.1.1 google.com f6f8179ac71eaabff12b8c024342109b

const ipv4s = extractIPv4s(refanged)
// => ['1.1.1.1']

const domains = extractDomains(refanged)
// => ['google.com']

const md5s = extractMD5s(refanged)
// => ['f6f8179ac71eaabff12b8c024342109b']
```

Network related extract functions (e.g. `extractDomains`) can take the following options:

- [excludePrivate](#excludeprivate) (IPv4, IPv6, domain, email and URL)
- [sort](#sort)
- [strict](#strict)

See [docs](https://ninoseki.github.io/ioc-extractor/) for more details.

Alternatively, if you want to extract a list of specific IoC types at once, you can use `partialExtractIOC`.

```ts
import { partialExtractIOC } from 'ioc-extractor'

const input = '1.1.1[.]1 google(.)com f6f8179ac71eaabff12b8c024342109b'
const ioc = partialExtractIOC(input, ['ipv4s', 'domains'])
console.log(ioc)
// => {"ipv4s":["1.1.1.1"],"domains":["google.com"]}
```

## IoC Types

This package supports the following IoCs:

- **Hashes**: MD5, SHA1, SHA256, SHA512, SSDEEP
- **Networks**: domain, email, IPv4, IPv6, URL, ASN
- **Hardwares**: MAC address
- **Utilities**: CVE (CVE ID)
- **Cryptocurrencies**: BTC (BTC address), ETH (ETH address), XMR (XMR address)
- **Trackers**: GA track ID (Google Analytics tracking ID), GA pub ID (Google Adsense Publisher ID)

## Refang Techniques

For **Networks** IoCs, the following refang techniques are supported:

| Techniques                           | Defanged                               | Refanged                        |
| ------------------------------------ | -------------------------------------- | ------------------------------- |
| `.` in spaces                        | `1.1.1 . 1`                            | `1.1.1.1`                       |
| `.` in brackets, parentheses, etc.   | `1.1.1[.]1`                            | `1.1.1.1`                       |
| `dot` in brackets, parentheses, etc. | `example[dot]com`                      | `example.com`                   |
| Back slash before `.`                | `example\.com`                         | `example.com`                   |
| `/` in brackets, parentheses, etc.   | `http://example.com[/]path`            | `http://example.com/path`       |
| `://` in brackets, parentheses, etc. | `http[://]example.com`                 | `http://example.com`            |
| `:` in brackets, parentheses, etc.   | `http[:]//example.com`                 | `http://example.com`            |
| `@` in brackets, parentheses, etc.   | `test[@]example.com`                   | `test@example.com`              |
| `at` in brackets, parentheses, etc.  | `test[at]example.com`                  | `test@example.com`              |
| `hxxp`                               | `hxxps://example.com`                  | `https://example.com`           |
| Partial                              | `1.1.1[.1`                             | `1.1.1.1`                       |
| Any combination                      | `hxxps[:]//test\.example[.)com[/]path` | `https://test.example.com/path` |

## Options

### `strict`

Whether to do strict [TLD](https://en.wikipedia.org/wiki/Top-level_domain) matching or not. Defaults to `true`.

### `refang`

Whether to do refang or not. Defaults to `false`.

### `punycode`

Whether to do [Punycode](https://en.wikipedia.org/wiki/Punycode) conversion or not. Defaults to `false`.

### `sort`

Whether to sort values or not. Defaults to `true`.

### `excludePrivate`

Whether to exclude private (not globally reachable) values or not. Defaults to `false`.

It applies to IPv4s, IPv6s, domains, emails (by their domain) and URLs (by their host). "Private" covers:

- IPv4: ranges marked as not globally reachable in the [IANA IPv4 Special-Purpose Address Registry](https://www.iana.org/assignments/iana-ipv4-special-registry/) (e.g. `10.0.0.0/8`, `127.0.0.0/8`, `100.64.0.0/10`), plus documentation ranges (e.g. `192.0.2.0/24`), multicast and reserved ranges.
- IPv6: ranges marked as not globally reachable in the [IANA IPv6 Special-Purpose Address Registry](https://www.iana.org/assignments/iana-ipv6-special-registry/) (e.g. `::1`, `fc00::/7`, `fe80::/10`), plus documentation ranges (`2001:db8::/32`, `3fff::/20`) and multicast. IPv4-mapped addresses (`::ffff:0:0/96`) are checked by their IPv4.
- Domains: [special-use domain names](https://www.iana.org/assignments/special-use-domain-names/) and their subdomains: `localhost`, `local`, `test`, `invalid`, `example`, `internal`, `home.arpa`, `in-addr.arpa` and `ip6.arpa`.

The `isPrivateIPv4`, `isPrivateIPv6`, `isPrivateDomain`, `isPrivateEmail` and `isPrivateURL` functions are also available.

## Alternatives

- [cmu-sei/cyobstract](https://github.com/cmu-sei/cyobstract)
- [fhightower/ioc-finder](https://github.com/fhightower/ioc-finder)
- [InQuest/python-iocextract](https://github.com/InQuest/python-iocextract)
- [sroberts/cacador](https://github.com/sroberts/cacador)
