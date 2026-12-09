# setup raku [![](https://github.com/Raku/setup-raku/workflows/test/badge.svg)](https://github.com/Raku/setup-raku/actions)

This action sets up a Raku environment for use in [GitHub Actions](https://docs.github.com/en/actions).

# Usage

See [action.yml](action.yml) for the details.

Basic:

```yaml
jobs:
  raku:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: Raku/setup-raku@v1  # By default, this sets up the latest rakudo
```

Matrix:

```yaml
jobs:
  raku:
    strategy:
      matrix:
        os:
          - ubuntu-latest
          - macos-latest
          - windows-latest
        raku-version:
          - "2020.06"
          - "2020.05.1"
          - "2020.02.1"
          - "2020.01"
          - "2019.11"
    runs-on: ${{ matrix.os }}
    steps:
      - uses: actions/checkout@v7
      - uses: Raku/setup-raku@v1
        with:
          raku-version: ${{ matrix.raku-version }}
```

## Other implementations

Besides [Rakudo](https://rakudo.org), this action can set up
[Raku++](https://raku.online) (`rakupp`) and
[Mutsu](https://github.com/tokuhirom/mutsu) (`mutsu`).
Choose one with `implementation`, and optionally pin it with `version`:

```yaml
      - uses: Raku/setup-raku@v1
        with:
          implementation: rakupp   # rakudo (default), rakupp or mutsu
          version: "5.11.0"        # defaults to latest
```

To test a module against all of them, add a matrix axis:

```yaml
jobs:
  raku:
    strategy:
      fail-fast: false
      matrix:
        os:
          - ubuntu-latest
          - macos-latest
        implementation:
          - rakudo
          - rakupp
          - mutsu
    runs-on: ${{ matrix.os }}
    steps:
      - uses: actions/checkout@v7
      - uses: Raku/setup-raku@v1
        with:
          implementation: ${{ matrix.implementation }}
      - run: raku -I. t/basic.rakutest
      # zef only comes with rakudo
      - if: matrix.implementation == 'rakudo'
        run: zef install --deps-only .
```

Every implementation is available as `raku` on `PATH`, next to its own
commands:

| implementation | commands                   | installing modules | platforms                           |
|----------------|----------------------------|--------------------|-------------------------------------|
| `rakudo`       | `raku`, `rakudo`, `zef`    | `zef install`      | Linux, macOS, Windows               |
| `rakupp`       | `raku`, `rakupp`, `raku++` | `rakupp install`   | Linux, macOS, Windows (x86_64 only) |
| `mutsu`        | `raku`, `mutsu`, `mzef`    | `mzef install`     | Linux, macOS                        |

`raku++` is not available on Windows.

Downloads of `rakupp` and `mutsu` are verified against the SHA-256 checksums
published with their releases.

## Inputs

| input            | default  | description                                              |
|------------------|----------|----------------------------------------------------------|
| `implementation` | `rakudo` | `rakudo`, `rakupp` or `mutsu`                            |
| `version`        | `latest` | version of the chosen implementation, or `latest`        |
| `raku-version`   |          | older name for `version`; existing workflows keep working |

## Outputs

| output           | description                                               |
|------------------|-----------------------------------------------------------|
| `implementation` | the implementation that was set up                        |
| `version`        | the version that was set up (what `latest` resolved to)   |
| `path`           | directory the implementation was installed into           |

# FAQ

## What versions are available?

For `rakudo`, try this command:

```console
curl -s https://rakudo.org/dl/rakudo | jq -r '. [] | select( .platform != "src" ) | .ver' | sort -r | uniq
```

For `rakupp` and `mutsu`, see their release pages:
https://github.com/ash/rakupp/releases and
https://github.com/tokuhirom/mutsu/releases.
Use the version without the leading `v`, e.g. `5.11.0`.
Older releases do not have builds for every platform.

# License

MIT
