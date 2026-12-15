# SALVO credits

[Back to SALVO](../README.md) · [Art and sound](#art-models-and-sound) · [Browser software](#browser-software) · [Local multiplayer](#local-multiplayer) · [Production tools](#asset-and-production-tools) · [Rights and distribution](#rights-and-distribution)

SALVO is in development. The [game lobby](../src/index.html) brings together eight Classic maps, including Vellara’s Pier 07, and **Survival → Sublevel Five**. These credits also cover the Old Town camera walk, the original waterfront renderer, the optional Linux server and the preserved v52 sources.

## Project contributors

The [project history](https://github.com/Kamausi/Salvo/commits/main/) records **Kamausi**, **Blake Harris** and **Claude** as Git authors. The [in-game credits](../src/index.html) and [original v52 credits](../versions/salvo-v52/README.md#credits) identify the game design, code, maps, synthesized sound and character equipment as work created for SALVO. The sections below credit the outside contributions and supplied materials.

SALVO’s environment work includes the [Pier 07 renderer](../modes/pier-07/src/engine.mjs), [C++ light baker](../modes/pier-07/tools/bake.cpp), [Classic pier layout](../src/environment/pier-layout.js), [material conversion](../src/environment/pier-layers.js) and [Old Town daylight calculations](old-town-daylight.md). The [Saltline review](../SALTLINE-INTEGRATION.md) records the supplied design reference and the features adopted.

## Art, models and sound

### Attributions to keep with the game

| Work | Creator and terms | Use in SALVO |
| --- | --- | --- |
| [Stylized Wood Pack](https://sketchfab.com/3d-models/stylized-wood-pack-4859a76994cc49e2ba451d204e24574d) | [Pasindu.Anjana](https://sketchfab.com/Pasindu.Anjana) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | SALVO selects log meshes, aligns them, normalizes their dimensions and scales them to form the woodpiles in Kestrel Valley. The [packed model](../src/assets/models/wood-pack.glb) retains its author and source metadata. |
| [Game Icons](https://game-icons.net/) | Lorc, Delapouite and contributors · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | The [Classic client](../src/game.js) embeds SVG paths and applies interface colors. |

### Poly Haven

[Poly Haven](https://polyhaven.com/license) releases these scans, models and environment maps under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). SALVO packs the surface scans as diffuse and OpenGL normal maps. Each credit file below links to the individual listings. The manifests record source URLs and checksums.

| Collection | Artists and materials | File records |
| --- | --- | --- |
| [Shared timber and concrete](../src/assets/environment/common/CREDITS.txt) | Dimitrios Savva photographed the weathered brown planks and made Concrete Slab Wall and Concrete Floor Worn 02. Rico Cilliers processed the planks. Rob Tuytel made Plywood. | [Common](../src/assets/environment/common/materials.json) |
| [Riviera](../src/assets/environment/riviera/CREDITS.txt) | Amal Kumar made Clay Roof Tiles 02, Worn Cracked Plaster, Monastery Stone Floor and Farm Furrows. Rob Tuytel made Cobblestone Square and Plastered Wall 03. Charlotte Baglioni made Grass Ground. Dirt Floor is by eye-candy.xyz. | [Riviera](../src/assets/environment/riviera/materials.json) |
| [Desert and valley surfaces](../src/assets/environment/oasis/CREDITS.txt) | James Ray Cock and Dario Barresi photographed Cliff Side, processed by Jenelle van Heerden. Dario Barresi made Gravelly Sand, Dimitrios Savva made Dense Sand, Amal Kumar made Red Sandstone Tiles and Rob Tuytel made Rough Plaster Broken. Charlotte Baglioni made Plaster Stone Wall 02. | [Oasis](../src/assets/environment/oasis/materials.json) |
| [Old Town bell towers](../src/assets/environment/campane/CREDITS.txt) | Charlotte Baglioni’s Plaster Stone Wall 02 also supplies the higher-resolution 2,048-pixel maps used on the stairs. | [Campane](../src/assets/environment/campane/materials.json) |
| [Old Town plaster and paving](../src/assets/environment/fontana/CREDITS.txt) | Rob Tuytel made Rough Plaster Broken and Cobblestone Square. Amal Kumar made Worn Cracked Plaster and Monastery Stone Floor. Vellara uses larger source scans of these four surfaces and Rob Tuytel’s Plastered Wall 03. | [Fontana](../src/assets/environment/fontana/materials.json) |
| [Ferro Yard models](../src/assets/props/ferro/CREDITS.txt) | Hank Kaamura made Lifebuoy, MP made Old Tyre, James Ray Cock made Utility Box 02 and Jule Bielitz made Industrial Storage Cart. | [Meshes and textures](../src/assets/props/ferro/manifest.json) |

The [Classic sky library](../src/assets/sky/) contains four HDR environments reduced to 128 × 64 RGBE, rotated and adjusted for exposure. Greg Zaal made [San Giuseppe Bridge](https://polyhaven.com/a/san_giuseppe_bridge), [Venice Sunset](https://polyhaven.com/a/venice_sunset) and [Blouberg Sunrise 2](https://polyhaven.com/a/blouberg_sunrise_2). Sergej Majboroda made [Quarry 01](https://polyhaven.com/a/quarry_01). Sublevel Five also [reuses the Common and Riviera surfaces](../src/modes/sublevel-five/environment.js).

### Vellara artwork and props

- **Upstairs fittings.** The [stair return study](visual-targets/vellara-rail.webp) is an original OpenAI image generation. SALVO builds the [pendulum clock](../src/environment/vellara-regulator.js) and [wash shelf](../src/environment/vellara-washshelf.js) from geometry in metres. [Matching game captures](vertical-access.md#the-view-back-to-the-stairs) show the two rooms.

- **Historical photographs.** Daniel van Strien’s [Europeana Historical Newspaper Photographs, 1890–1946](https://huggingface.co/datasets/biglam/europeana-newspaper-photographs/tree/d7940d4419f68ee6704d0bef040bacdba608340e) supplied two crops. The [21 June 1925 issue of Berliner Börsenzeitung](https://www.europeana.eu/item/9200355/BibliographicResource_3000117724289), page 18, comes from Staatsbibliothek zu Berlin – Preußischer Kulturbesitz. The [3 November 1933 issue of Vreme](https://www.europeana.eu/item/9200339/BibliographicResource_3000095261418), page 1, comes from the University of Belgrade. Both records carry [Public Domain Mark 1.0](https://creativecommons.org/publicdomain/mark/1.0/). The [source records](../art/vellara/press/README.md) preserve the names, dates, page coordinates and credits. SALVO created the Italian copy, captions, typesetting, paper wear, and placement on the two benches and in the produce crates.
- **Wine labels.** The [tower and boats](../art/vellara/labels.png) are original OpenAI image generations for SALVO. The producers, artwork and vintages are fictional.
- **Morning deliveries.** The [worn oak](../src/assets/props/vellara/oak.json) started with an original OpenAI image generation. SALVO built the demijohn, woven willow, bottle crate, corks, linen, bread trough and pears in code. [Crockery](https://crockery.kogus.dev/) supplied the jug and bowl geometry and surface maps under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The [source manifest](../src/assets/props/vellara/kogus/kogus.json) identifies the input GLBs, material channels, reductions and hashes. The cooker uses [meshoptimizer](https://github.com/zeux/meshoptimizer) through Three.js r187’s example modules.
- **Garden beds.** [Rootcause](https://github.com/wrong-nebula/rootcause/tree/3c993c50bb1ac86576d937660b1fc7a65131b9a1) by wrong-nebula provided the six [fern and fescue templates](../src/assets/props/vellara/rootcause/fronds.json) under the [MIT licence](../licenses/Rootcause.txt). The Small White butterfly comes from [AnimaJS](https://github.com/maxliebscher/animaJS/tree/374d16304317e495581cc9404f295bf056ac543b) by maxliebscher under the [MIT licence](../licenses/AnimaJS.txt). SALVO separated [five articulated parts](../src/assets/props/vellara/anima/white.json), fitted the six feet to the flowers and wrote the flight and landing motion.
- **Rain on the paving.** SALVO adapted the [RainyGS impact calculation](https://github.com/zju3dv/PhysStudio/blob/63a2a0ef329cb8d31cf4b5c10da4cf5d4dd753e9/rainy_gs/physics.py#L315-L362) from ZJU3DV’s PhysStudio for the [offline ripple solver](../tools/studio/ripples.cjs). The [Apache 2.0 licence and change notice](../licenses/PhysStudio.txt) travel with the build. The solver samples a uniform depth and stores slopes for the existing wet stone shader.

- **1917 posters.** Enrico Lionne’s [Banca Italiana di Sconto](https://commons.wikimedia.org/wiki/Special:PermanentLink/1035020530) comes from the Library of Congress, Prints and Photographs Division, [cph.3g12052](https://hdl.loc.gov/loc.pnp/cph.3g12052), via Wikimedia Commons. Commons marks it public domain. Achille Lucien Mauzan’s [Sottoscrivete! Credito Italiano](https://commons.wikimedia.org/wiki/Special:PermanentLink/1130996895) comes from [Halloween HJB on Flickr](https://www.flickr.com/photos/72185053@N00/49948891933/) via Commons, which records CC0 for the reproduction. SALVO resized both proportionally and added paper borders. The [print register](../licenses/Vellara-Prints.json) records rights statements and image hashes.
- **Rubble and footprints.** DetailKit contributors released the [Broken Brick and Brick and Chips meshes](../src/assets/props/vellara/detailkit.json) and the [wet sole artwork](../src/assets/props/vellara/damp.json) under CC0 1.0. The [import guide](detailkit.md) distinguishes the starter art from the separately licensed extension.
- **Plants and fruit.** [WeedsJS](../licenses/WeedsJS.txt) by maxliebscher generated [daisy, ivy, plantain, sage, stonecrop, wall fern and white clover](../src/assets/props/vellara/plants.json). Princeton University’s [Infinigen](../licenses/Infinigen.txt) apple generator supplied [three seeded shapes](../src/assets/props/vellara/orchard.json) for market stalls and baskets. The [London plane leaf](../art/foliage/README.md) is original image-generated art.
- **Project art.** SALVO’s [four fictional prints](../src/assets/props/vellara/prints.webp) and [plaster damage and travel cases](../src/assets/props/vellara/household.json) use original image-generated sheets. The [fictional family album](../licenses/Vellara-Prints.json) uses OpenAI ImageGen. The [texture guide](old-town-textures.md) lists these four source PNGs kept outside the repository.
- **Workshop models.** The [glazed pitcher](../src/assets/props/vellara/ewer.json), [balance pan and weight](../src/assets/props/vellara/brass.json), [bronze lamp screen](../src/assets/props/vellara/rosette.json) and [cabinet plate](../src/assets/props/vellara/escutcheon.json) have project-specific [authoring recipes](studio-stack.md).
- **Tanners’ Lane workrooms.** SALVO created the original [Modelli fashion plates](../src/assets/props/vellara/modelli.json) with OpenAI image generation. The [tissue markings](../tools/studio/modelli.cjs), [basket of cloth bolts and fictional Vellara sewing machine](../src/environment/vellara-tailor.js) are original procedural work.
- **Dressmaking studies.** M. P. Leven’s [1936 dress study](https://www.parismuseescollections.paris.fr/en/node/630929) at Palais Galliera, Paris Musées, informed the sketches. The Ministry of Information’s [*Make Do and Mend*, 1942](https://www.iwm.org.uk/collections/item/object/205199740) (IWM D 11594) informed the tissue folds. [*Sarte al lavoro* in Pisa](https://patrimonio.archivioluce.com/luce-web/detail/IL0000017391/12/sarte-al-lavoro.html) from Archivio storico Istituto Luce informed the worktables.
- **Machine studies.** [Agence Rol’s 1914 photograph](https://commons.wikimedia.org/wiki/File:Princess_Margaretha_of_Sweden_sewing_for_the_Red_Cross_1914.jpg) from the Bibliothèque nationale de France shows a treadle machine in use. [Panjigally’s 2010 photograph of a Jones Family machine from around 1935](https://commons.wikimedia.org/wiki/File:Jonescs.jpg) ([CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)) informed the hand crank and gilt finish. None of these reference images are distributed with SALVO.
- **East Bakers’ Row.** SALVO's [crust artwork](../src/assets/props/vellara/crust.json) uses an original OpenAI image generation master. The [tile baker](../tools/studio/crust.cjs) derives the normal and roughness maps. The willow basket, rolls, moulds, whisk, cotton sacks and bread tally are original procedural assets. The [sieves](https://www.museum-eu.it/index.php/products-k2/categories/alimenti/item/12-setaccio) and [bread peel](https://www.museum-eu.it/index.php/products-k2/categories/alimenti/item/15-pala) at the Museo Civico di Leonessa informed the wooden tools.
- **Bakers’ Row interiors.** SALVO draws the [shop slates and ceramic borders](../src/environment/vellara-forno.js) from a seeded canvas. The [upstairs fittings](../src/environment/vellara-bakers-rooms.js) reuse the local harbour chart, wood and ceramic designs.
- **Market and spring houses.** SALVO draws the [woven stall canvas](../src/environment/vellara-market-cloth.js), [citrus panels and tile borders](../src/environment/vellara-provisions.js) and [fishmonger sign](../src/environment/vellara-pescheria.js) in code. The [Wine Street prints](../src/environment/vellara-cantina.js) reuse the two existing bottle labels.
- **Upper rooms.** The [folding fans and stitched panels](../src/environment/vellara-needlework.js), [lavender and olive prints](../src/environment/vellara-herbarium-wall.js), [hand-tinted views of the coast and valley](../src/environment/vellara-vedute.js) and [garment patterns](../src/environment/vellara-drafting.js) are original procedural artwork. The [barometers](../src/environment/vellara-barometer.js) reuse SALVO’s harbour dial. The straw hats, scarves, keys and fringe use existing materials.
- **Bakery reference photographs.** The Victoria and Albert Museum’s [aluminium mould](https://collections.vam.ac.uk/item/O381847/) and The Metropolitan Museum of Art’s [handled pewter mould](https://www.metmuseum.org/art/collection/search/193308) informed the proportions. The copper finish is an interpretation. The coupon typography draws on [CIDRA, Imola via Biblioteca Salaborsa, Bologna](https://www.bibliotecasalaborsa.it/bolognaonline/objects/entra_in_vigore_la_carta_annonaria) and the [bread coupons reproduced by Storiologia](https://www.storiologia.it/mussolini/razionamenti.htm). The fictional shop and its records carry no claim of historical accuracy. These photographs are study references only and are excluded from distribution.
- **Runner detail.** The [wool baker](../tools/studio/wool.cjs) draws SALVO’s madder medallions and sage stars in code at 1280 × 2560 each. The yarn and dye wear share that grid. The fine pile uses an independent repeat.
- **La Fonte.** [Ceramic studies and photo credits](old-town-la-fonte.md#photographic-references) cover the Calzi and Chini pieces photographed by Francesco Bini and the historic gallery image from Faenza. The wheel, handle, hand-painted motifs, shelf, cups and towels are original SALVO assets.
- **East Little Square bookshop.** Original image-generated SALVO artwork supplies the [April accounts](../src/assets/props/vellara/accounts.webp), [watercolour covers](../src/assets/props/vellara/bookseller.webp), [distemper](../src/assets/props/vellara/distemper.webp) and [two-view reference](visual-targets/vellara-bookseller.webp). The ledger, shop addresses and print titles are fictional. The enamel arrow, labels and bindings use original drawing code. See the [source checksums and cook](../tools/studio/ledger-lamp/README.md#paper-and-paint).
- **Entrance floors.** Original seeded clay, glass, fractures and surface wear. [Photographs by Sailko and Marcok](old-town-joinery.md#concept-and-photographic-references) informed the floor study. The [lighting for the leaves and paper](../src/environment/vellara-windfall.js) comes from the game's own folded meshes.
- **Painted shop doors.** Original image-generated SALVO timber and [packed relief](../src/assets/props/vellara/shutter.json). Photographs by Threecharlie, Tony Hisgett and Marco Ober informed the shape of the metal fittings and the wear on the wood. See the [image credits and licenses](old-town-joinery.md#concept-and-photographic-references). The [door geometry](../src/environment/vellara-shutters.js) is original.
- **Little Square ledger lamp.** The [original lamp design](../tools/studio/ledger-lamp/lamp.json) records three design references. [Harp Gallery](../tools/studio/ledger-lamp/dossier/harp.txt) supplied the scale through its catalogue dimensions. [Olde Good Things](https://ogtstore.com/antique-lamps/antique-emeralite-fluted-brass-bankers-desk-lamp/) and [the history of Emeralite](https://emeralite.com/history) informed its shape and period details.
- **Pier 07.** The [waterfront asset record](../modes/pier-07/docs/ASSETS.md) identifies the original harbor and paving textures, procedural equipment and retained operator inputs. Classic also uses [packed copies of those two texture sheets](../src/assets/pier/sheets.json). The [visual review](visual-targets/README.md) distinguishes generated reference boards from in-engine captures. The [map selection images](../src/assets/map-views/) come from the [capture pipeline](../tools/visual_review.py).

### Interface and typography

The nine illustrations came from the project owner’s **Pictures.zip**. The [original PNG records](../licenses/Menu-Art-PROVENANCE.json) preserve filenames and hashes. The [runtime manifest](../assets/menu/runtime/manifest.json) lists the WebP conversions under their earlier paths. The [current menu art directory](../src/assets/front-art/) contains the nine converted files. The original PNGs are outside this checkout.

The [six local WOFF files](../src/assets/fonts/) use the SIL Open Font License 1.1. The [font register](../licenses/fonts/PROVENANCE.json) records Google Fonts source URLs and original and packed hashes.

| Family | Weights | Copyright and notice |
| --- | --- | --- |
| Big Shoulders Display | 600, 800 | [The Big Shoulders Project Authors, 2019](../licenses/fonts/big-shoulders-display-OFL.txt) |
| Chivo | 400, 500, 700 | [The Chivo Project Authors, 2019](../licenses/fonts/chivo-OFL.txt) |
| JetBrains Mono | 500 | [The JetBrains Mono Project Authors, 2020](../licenses/fonts/jetbrains-mono-OFL.txt) |

### Characters, equipment and supplied game content

The [in-game credits](../src/index.html) and [v52 comparison](v52-compatibility.md) identify content shared by Classic and v52.

- The base soldier uses a [MakeHuman](https://www.makehumancommunity.org/) mesh (CC0) fitted to **ANSUR II** measurements. The project credits SALVO for the gear. The [Classic client](../src/game.js) credits the supplied *Rifle Idle* FBX for the glove geometry and a supplied motion for the menu preview.
- The [project notes](../CURRENT-BACKLOG.md) identify a supplied Meshy model for Nightshade. Pier 07 reuses the operator from the supplied SALVO Sunbreak package. Its [operator record](../modes/pier-07/docs/ASSETS.md#operator) gives both input hashes and explains the animation conversion.
- The [equipment](../src/assets/guns/) adapts the Fab packs *Free Pack - Weapon*, *Weapons FREE* and a low-poly pack. The [v52 credits](../versions/salvo-v52/README.md#credits) list four original models and the attachments. The [vehicle assets](../src/assets/vehicles/) include the Fab models ATV_N1, MSH_N2 and FA_N26.
- [Sublevel Five](../licenses/Sublevel-Five-PROVENANCE.json) began with a supplied HTML game. The record lists eleven missing companion files. The [offline adaptation](../src/modes/sublevel-five/game.js) uses procedural substitutes. The legacy reference to Mixamo locomotion describes a missing companion animation.

### Sound

Classic synthesizes [room response and ambience](../ACOUSTIC-SCENE.md), [vehicle and supply sounds](../WORLD-AUDIO.md) and other effects in the browser. The foley effects adapt [BenDBSS’s MIT-licensed Riposte code](../licenses/Riposte-LICENSE). The [upstream notice](../licenses/Riposte-UPSTREAM-NOTICE.md) describes separate terms for Riposte recordings, music, branding and animation. SALVO’s [Sublevel Five audio](../ZOMBIES-AUDIO.md) uses its own sound events. The waterfront renderer synthesizes [movement and environmental sounds](../modes/pier-07/src/sound.mjs) and its [trailer soundtrack](../modes/pier-07/tools/soundtrack.mjs).

## Browser software

| Project and contributors | What SALVO uses | Terms and records |
| --- | --- | --- |
| [Three.js](https://github.com/mrdoob/three.js), three.js authors | Classic and Sublevel Five share [r187 with GLTFLoader and SkeletonUtils](../src/vendor/three-r187.js). The original waterfront renderer uses two r187 [ES modules](../modes/pier-07/vendor/). | MIT · [shared notice](../licenses/THREE_LICENSE.txt) · [Pier 07 notice](../modes/pier-07/vendor/THREE-LICENSE) |
| [Rapier](https://github.com/dimforge/rapier), Dimforge EURL | Classic embeds `@dimforge/rapier3d-compat` 0.21.0 and its WebAssembly for [local destruction](../src/environment/destruction.js). The match simulation owns movement, solid cover, scoring and damage. | [Apache 2.0](../licenses/Rapier-LICENSE) · [integrity and wrapper changes](../licenses/Rapier-PROVENANCE.json) |
| [Claude-of-Duty](https://github.com/mshumer/Claude-of-Duty/blob/d9b237b75c9304ab8d9ef4cfa0c3568c7c11a853/src/fx/lights.js), mshumer | Classic adapts the pool of two lights for short flashes, with reset and input checks. The [original import record](../licenses/Claude-of-Duty-PROVENANCE.json) refers to the renderer at import time. | [MIT](../licenses/Claude-of-Duty-LICENSE) |
| [Riposte: Frontline](https://github.com/BenDBSS/Riposte-Frontline-Source/tree/31ca050d8ce59f4885c01a3237f68cdf186c9b60), BenDBSS | The `RiposteFoley` section of [Classic](../src/game.js) adapts procedural synthesis recipes only. The adaptation excludes upstream music, recordings, the logo and character animation. | [MIT code](../licenses/Riposte-LICENSE) · [upstream exclusions](../licenses/Riposte-UPSTREAM-NOTICE.md) |
| [Shader Skills](https://github.com/gokayfem/shader-skills/tree/6b5b79a60355a65126fede68501b22306bfc43be), gokayfem | Five [GLSL functions](../src/vendor/water.glsl) for fountain waves, transmission, Fresnel reflection and caustics. Gökay Aydoğan’s [GLSL Studies](https://github.com/gokayfem/glsl-studies/tree/fbd8580b87b6b29578f3a4a0f9249128a7de64c9) informed SALVO’s own rain and ceramic shaders. | [MIT](../licenses/Shader-Skills.txt) · [selection and comparisons](studio-stack.md#old-town-water-and-painted-glaze) |

[Supabase](https://supabase.com/) provides optional Auth and Data APIs for [cloud saves](../SUPABASE.md). The [client](../src/cloud-save.js) uses browser `fetch` and ships without a Supabase SDK. The [database setup](../supabase/) targets PostgreSQL.

## Local multiplayer

The optional [Classic match server](../server/build.sh) and [guest directory](../services/README.md) reuse code from [v52](../versions/salvo-v52/). Both run on loopback for development. Their build tools and server libraries stay outside the browser package.

| Component | Source and contributors | Role and terms |
| --- | --- | --- |
| Match server | [SALVO v52 C++ server](../versions/salvo-v52/server/match_server.cpp), [Classic changes](../server/classic.patch) and [simulation bridge](../server/bridge.c) | The build applies the changes to a working copy. Each local match uses the same [simulation](../src/assets/sim.wasm) as the Classic browser client. |
| WebAssembly Binary Toolkit (WABT) | [WebAssembly Community Group participants](https://github.com/WebAssembly/wabt) | `wasm2c` converts the Classic simulation to C. The executable links the matching WABT runtime. Tested with 1.0.34 and 1.0.36. [Apache License 2.0](https://github.com/WebAssembly/wabt/blob/main/LICENSE). |
| Salvo Script | [SALVO script engine](../versions/salvo-v52/salvoscript.js) and [QuickJS](https://bellard.org/quickjs/) by Fabrice Bellard and Charlie Gordon | The server embeds QuickJS [2026-06-04](../versions/salvo-v52/server/vendor/quickjs/VERSION) for script execution. [QuickJS MIT notice](../versions/salvo-v52/server/vendor/quickjs/LICENSE). |
| Guest matchmaking | [SALVO Rust service](../services/src/main.rs) and [v52 process manager](../versions/salvo-v52/services/src/orchestrator.rs) | The directory compiles the original process manager to start local matches. The [v52 service manifest](../versions/salvo-v52/services/Cargo.toml) declares MIT for the v52 crate. |

The [active service manifest](../services/Cargo.toml) lists six direct Rust dependencies. Its [Cargo lockfile](../services/Cargo.lock) pins the full dependency tree.

| Package | Contributors | License |
| --- | --- | --- |
| [Axum 0.7.9](https://crates.io/crates/axum/0.7.9) and [Tokio 1.54.1](https://crates.io/crates/tokio/1.54.1) | Tokio project contributors | MIT |
| [tracing 0.1.44](https://crates.io/crates/tracing/0.1.44) | Eliza Weisman and Tokio contributors | MIT |
| [serde_json 1.0.154](https://crates.io/crates/serde_json/1.0.154) | Serde contributors | MIT or Apache 2.0 |
| [libc 0.2.191](https://crates.io/crates/libc/0.2.191) | Rust project contributors | MIT or Apache 2.0 |
| [getrandom 0.2.17](https://crates.io/crates/getrandom/0.2.17) | The Rand Project Developers | MIT or Apache 2.0 |

Additional license terms apply to indirect dependencies of the Linux build.

| Package | Contributors | License |
| --- | --- | --- |
| [matchit 0.7.3](https://crates.io/crates/matchit/0.7.3) | Ibraheem Ahmed and Julien Schmidt (HttpRouter) | MIT and BSD 3-Clause |
| [unicode-ident 1.0.27](https://crates.io/crates/unicode-ident/1.0.27) | David Tolnay and Unicode, Inc. | MIT or Apache 2.0, plus Unicode License v3 |
| [sync_wrapper 1.0.2](https://crates.io/crates/sync_wrapper/1.0.2) | Actyx AG | Apache 2.0 |
| [memchr 2.8.3](https://crates.io/crates/memchr/2.8.3) | Andrew Gallant and bluss | Unlicense or MIT |

### Preserved v52 sources

The [compatibility review](v52-compatibility.md) documents the differences between the original v52 simulation and Classic. The archived [C++ simulation](../versions/salvo-v52/sim.cpp) has its own replay behavior. [Theater recovery](../src/replay/v52.js) uses the archived [v52 WASM](../versions/salvo-v52/sim.wasm) to verify recordings offline. The [private rules menu](../services/src/presets.rs) reuses all ten [v52 scripts](../versions/salvo-v52/server/scripts/) through the match host. The archived client uses Three.js r128 and GLTFLoader under the [original MIT notice](../versions/salvo-v52/vendor/THREE_LICENSE.txt).

The historical account and progression services retain their own [lockfile](../versions/salvo-v52/services/Cargo.lock). Their dependencies include tower-http, Serde, rusqlite with SQLite, Argon2, HMAC, SHA-2, hex, base64, rand and tracing-subscriber. The current guest directory leaves the historical account database and ranked services offline.

## Asset and production tools

Players can run the packaged game offline without installing these tools. Each tool has its own license. Source artwork and third-party assets can have separate terms.

| Project and contributors | Use in production |
| --- | --- |
| [meshoptimizer](https://github.com/zeux/meshoptimizer), Arseny Kapoulkine · [MIT](../licenses/meshoptimizer-LICENSE.md) | The Classic hand data records v0.23 as its mesh optimizer. |
| [Blender and Cycles](https://www.blender.org/), Blender contributors · [MCP for Blender 2.5.3](https://pypi.org/project/mcp-for-blender/2.5.3/), Siddharth Ahuja and contributors · GPL-3.0-or-later | Prop modeling, baking and an optional local Blender bridge. The [studio lockfile](../tools/studio/uv.lock) pins the bridge and MCP packages. |
| [Infinigen](https://github.com/princeton-vl/infinigen), Princeton University · [BSD 3-Clause](../licenses/Infinigen.txt) | [Apple shapes](../tools/studio/infinigen_fruit.py) use FruitFactoryApple 1.27.0. |
| [WeedsJS](https://github.com/maxliebscher/WeedsJS), maxliebscher · [MIT](../licenses/WeedsJS.txt) | Version 0.15.0 produced the [plant templates](../src/assets/props/vellara/plants.json). |
| [DetailKit](detailkit.md), LucasQ520 and contributors | The game uses selected CC0 starter meshes and decal artwork. The GPL Blender add-on remains external. |
| [Foil](https://github.com/codepawl/foil/tree/0ab1d816331d7870a829746404ef6e0852ccd86e), CodePawl · MIT | [Secondary UVs](studio-stack.md#foil-and-pitcher-occlusion) allow the pitcher’s ambient occlusion bake to preserve the painted texture. |
| [Sculta](https://github.com/wrong-nebula/sculta), wrong-nebula · GPL-3.0-or-later | The [rosette drawing](../tools/studio/rosette.sculta) produces the pierced bronze light cover. |
| [OpenSCAD](https://openscad.org/) and [AgentSCAD](https://github.com/Kevoyuan/AgentSCAD/tree/1d7c58e97655f2ac2315bbc5c3e0b562c48006d8), Kevoyuan · AgentSCAD MIT | The [cabinet hardware drawing](../tools/studio/escutcheon.scad) and [comparison](old-town-textures.md) check the scale of the brass casting. |
| [Construct 1.4.0](https://github.com/rtmandreyev/construct/tree/e94b1ff95b9a028a8dcf1cb06a984d2e4cc2e2aa), Artyom Andreyev · Apache 2.0 | Offline scene description and glTF export for the [bookshop lamp](../tools/studio/ledger-lamp/) using the Python engine. The Blender plug-in is separate. |
| [OmniCAD-Skill 1.3.0](https://github.com/Haruhi764/OmniCAD-Skill/tree/f717b5b64c79ae8d09d4aa793aac70e9698e6696), OmniCAD-Skill contributors · MIT | [Editable DXF and dimension checks](../tools/studio/ledger-lamp/CAD.md) for the lamp. |

[Python](https://www.python.org/) and [Node.js](https://nodejs.org/) run builds and tests. Evan Wallace’s [esbuild](https://esbuild.github.io/) 0.25.12 packages the [renderer](../tools/vendor_three.mjs). The [texture pipeline](old-town-textures.md) uses ImageMagick, libjpeg-turbo, libwebp and FFmpeg. The [capture tools](../modes/pier-07/README.md) use Microsoft Playwright, Chromium, FFmpeg, x264 and ffprobe. [GitHub Actions](../.github/workflows/) runs the project checks and packages.

### External studies and exchange formats

- **Vegetation and rain references.** [EX3D Tree Lab](https://github.com/EX3D/treelab/tree/0c6a77de2b6fe72158827e05e87085937fb5b24e) and [TreeGen Studio](https://github.com/SamG-Coder/ProcThreeTree/tree/591002a62b6807d3876162e8477370ed8c5f1d5d) informed the [canopy silhouette checks](../tools/test_vellara_crowns.cjs). [PhysStudio’s plant study](https://github.com/zju3dv/PhysStudio/tree/63a2a0ef329cb8d31cf4b5c10da4cf5d4dd753e9/plant_wilting) informed the [citrus exposure model](vellara-citrus.md). The precipitation work in [ABYSSAL](https://github.com/Token-Gremlin/natural-disasters/blob/d2bae38301ff43bc1d43bfdfd9477a552ca5420b/src/weather/Precipitation.js#L112-L122) informed the use of a shared wind direction.
- **Editable models.** [Silex](https://github.com/silex3d/silex) runs offline for a [copper outlet measurement](../tools/studio/silex/README.md). The [cartwheel study](../tools/studio/cartwheel/README.md) follows the editable program approach of [Code Any Shape](https://dyfcalid.github.io/code-any-shape/) using original geometry measured on Classic’s carts. No training examples or weights are bundled.
- Soluyanov Sergey’s [BuildingNodes](buildingnodes.md) provides a GPLv3 Blender study of facade dimensions and openings.
- [TexWeft](texweft.md) by Zerania Labs supplies three published example files under its example terms. The [example data](../tools/studio/texweft/) ships in the source tree. The Windows application is proprietary.
- The [Fab cache reader](studio-stack.md#review-a-local-fab-cache) understands GuangminJu’s fab-megascans-mcp manifest. Listings require individual rights checks. [SDFleap](sdfleap.md) is restricted to noncommercial research or evaluation and stays outside the production pipeline.
- [FronkonGames, GameDev Toolkit and TeamGravity](sources.md) supplied discovery catalogs. The [studio guide](studio-stack.md) distinguishes technique references, code imports and tools that were evaluated and set aside.

## Rights and distribution

SALVO has no top-level license granting blanket reuse. Verify project permissions and the terms of each included work before distribution. Keep the relevant [license texts](../licenses/), credits and notices with each package, including the notices for any libraries linked into a distributed server. Checksums in the source records identify the files used.

**Before distributing assets separately**, verify the owner’s grants for the supplied illustrations, character and motion files, the Sublevel Five source and the Fab listings. The repository has no complete item-by-item redistribution record for these inputs or the [two tank meshes](../src/assets/models/). A free download or a packed copy does not establish a separate asset license. See the [asset intake policy](sources.md).
