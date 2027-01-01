# Third-Party Notices

This project is distributed under the MIT License (see [`LICENSE`](LICENSE)). It
also incorporates or adapts the following third-party works, which remain under
their own terms.

## Paper Shaders

- **Project:** Paper Shaders
- **Source:** <https://github.com/paper-design/shaders>
- **Website:** <https://shaders.paper.design>
- **License:** Apache License, Version 2.0

The dithering warp background in `src/ShaderBackground.jsx` is adapted from the
Paper Shaders `warp` shape with 8×8 Bayer ordered dithering. The shader was
**modified and simplified for standalone WebGL2 use**: the Paper Shaders runtime
and its React/WebGL wrapper are not used, the shader was inlined as raw GLSL,
and the uniforms, palette, and render loop were reduced to the single static
background this site needs. The result is a derived work of the original.

The original work is:

> Powered by Paper Shaders
> <https://shaders.paper.design>

### Apache License 2.0 attribution notice

```text
Copyright Paper Shaders contributors

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

A full copy of the Apache License 2.0 is available at
<https://www.apache.org/licenses/LICENSE-2.0>.

## Visual assets

- `public/apple-frames.png` is adapted from the redesign by **`@Fayezheng_`** and
  is used with attribution to its original author. It is not covered by this
  project's MIT License; all rights remain with the original author.
- The Relaxin icon assets (`public/relaxin-icon.png`, `public/relaxin-icon.svg`,
  and `public/relaxin-apple-touch-icon.png`) are trademarks and artwork of
  **OwnGoal Studio** and identify the Relaxin product. They are not licensed for
  reuse as marks for other products or projects.

The MIT License in [`LICENSE`](LICENSE) covers the source code of this website
only. It does not grant rights to the third-party works described above.
