# onecx-create-workspace

This library was generated with [Nx](https://nx.dev).

## Creating a workspace

```sh
npx @onecx/create-workspace <flavor> <product> [--appPrefix=<prefix>] [--ci=<none|github|gitlab>] [--directory=.]
```

Flavors: `angular`, `ngrx`, `standalone-ngrx`, `react`. The positional product
still names the workspace directory. Creation is non-interactive.

All flavors bootstrap with Nx 24.2.1.

The optional `appPrefix` defaults to the empty string. Both `--appPrefix=acme`
and `--appPrefix acme` are supported. Pass an explicit empty string with
`--appPrefix=""` or `--appPrefix ""`; empty values are forwarded to the preset.
Use lowercase kebab-case without a trailing separator (for example `acme-corp`).

```sh
npx @onecx/create-workspace ngrx orders                    # orders-ui / orders-bff
npx @onecx/create-workspace ngrx orders --appPrefix=""     # orders-ui / orders-bff
npx @onecx/create-workspace ngrx orders --appPrefix=onecx  # onecx-orders-ui / onecx-orders-bff
npx @onecx/create-workspace react orders --appPrefix=acme  # acme-orders-ui / acme-orders-bff
```

The same option is available directly on the Angular, NgRx, standalone NgRx
and React generators and both presets, for example:

```sh
nx g @onecx/angular-generator:ngrx orders --appPrefix=acme --non-interactive
nx g @onecx/react-generator:react orders --appPrefix="" --non-interactive
```

The prefix is applied once to the normalized product slug; names supplied by
users are never stripped of an existing `onecx-` segment. Package/project/chart
and operator microservice identities use `<prefix-><product>-ui`. Build output
and Docker COPY use `dist/<application-identity>/`; Docker, development proxy
and OpenAPI use the matching `<prefix-><product>-bff:8080` hostname.

Federation remote names use camelCase (for example `acmeOrdersUi`), exposed
modules use PascalCase plus `Module` (`./AcmeOrdersUiModule`), and web-component
tags use `<application-identity>-component`. Angular remote module filenames
use `<application-identity>.remote.module.ts`. Copy the matching identifiers
from generated Helm values when registering the application in OneCX.

Routes and product registration are independent of `appPrefix`: Angular keeps
its product-based `/mfe/<product>/` route (the existing camelCase Helm route
behavior is unchanged), while React retains `onecx-<product>` product registration,
`/onecx-<product>` product base path and `/mfe/onecx-<product>/` asset base.
Framework packages, APIs, sharing scopes and OneCX branding are unchanged.

`--ci` adds a pipeline to the new repository: `github` calls the shared OneCX
workflows, `gitlab` writes a `.gitlab-ci.yml`, `none` (default) adds nothing.
Any other value stops before the workspace is created. The README of the new
repository lists the secrets and settings the pipeline needs.

### Creating into the current folder

By default the workspace goes into a new folder `<product>`. `--directory=.`
puts its files directly into the current folder, for example an empty, freshly
cloned repository:

```sh
cd my-repository
npx @onecx/create-workspace ngrx orders --directory=.
```

- The folder may contain `.git`, `README.md`, `LICENSE`, `.gitignore` and
  `.gitattributes`. With any other entry nothing is generated.
- `LICENSE` and `.gitattributes` are kept. `.gitignore` gets the generated rules
  followed by the existing ones. `README.md` gets the generated text followed by
  the existing text.
- An existing repository and its history are kept, otherwise one is initialised.
- The workspace is generated in a temporary `create-workspace-tmp-*` subfolder
  and moved up. A failed generation removes it and leaves the folder as it was.
  If the command is interrupted, delete that subfolder yourself.
- If a failed move cannot be undone, the subfolder is kept and the error names
  it. Previous files that could not be restored are in its `.previous` folder.
- `.` is the only supported value.

## Building

Run `nx build create-workspace` to build the library.

## Running unit tests

Run `nx test create-workspace` to execute the unit tests via [Jest](https://jestjs.io).

### Creating from a spec file

`npx @onecx/create-workspace <product> --spec=onecx.yaml` creates the app
together with its features and pages. The flavor and the app options come from
the `app` section of the file. The file format is documented in
[Generate from a spec file](https://onecx.github.io/docs/documentation/current/onecx-nx-plugins/from-spec.html).
