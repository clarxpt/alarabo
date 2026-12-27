# AlaraBO

[![CI](https://github.com/clarxpt/alarabo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/clarxpt/alarabo/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-React-3178c6.svg)

Interactive educational simulator for occupational radiation protection (ALARA) in operating rooms and fluoroscopy-guided procedures.

**[Try the live demo](https://alarabo.lovable.app/)** (interface in European Portuguese)

![AlaraBO simulator: operating-room plan view with the C-arm at LAO 40 degrees and the simulated exposure of four staff members](docs/images/simulator-preview.png)

## Why

Scatter radiation is invisible, so it is hard to build intuition about where to stand, how long to screen and what a change of projection does to the people around the table. AlaraBO lets a team move around a schematic operating room and see a simplified exposure estimate respond in real time.

The project started in a Portuguese hospital department and, according to its maintainer, is used by about 20 healthcare professionals there. This describes adoption, not scientific validation.

## Features

| Area              | What you can do                                                                                      |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| Staff             | Place four roles: radiographer, lead surgeon, anaesthetist, nurse                                    |
| Procedures        | Orthopaedics, cardiology, vascular surgery, ureterorenoscopy, pain medicine, central venous catheter |
| Time and distance | 0.1 to 10 minutes of fluoroscopy, 0.5 to 5 m from the isocentre                                      |
| C-arm             | LAO/RAO up to 100°, cranial/caudal up to 30°                                                         |
| Shielding         | No apron, 0.25 mm Pb or 0.5 mm Pb; thyroid collar and lead glasses (recorded, not quantified)        |
| Review            | Save scenarios locally and compare them with reference values                                        |
| Learning          | Time, distance and shielding principles, in Portuguese                                               |

## Educational use only

Numerical outputs are illustrative proxies. They are not validated effective dose, not personal dosimetry and not a basis for clinical or radiation-protection decisions.

## Documentation

- [Methodology](METHODOLOGY.md): equations, assumptions and limitations
- [References](REFERENCES.md): literature and legal context
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)

## Development

React, TypeScript, TanStack Start, Vite and Vitest. Requires Node 24 (or 22.22.2+) and Bun. Built originally with Lovable.

```sh
git clone https://github.com/clarxpt/alarabo.git
cd alarabo
bun install --frozen-lockfile
bun run dev
```

Checks run by CI: `bun run lint`, `bun run test`, `bun run build`, `bun audit` and a pattern-based scan of Git history. These are not a security audit or a scientific calibration.

## License

Original project code is available under the [MIT License](LICENSE). Third-party components remain subject to their own licenses and notices.
