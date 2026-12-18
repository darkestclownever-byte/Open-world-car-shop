# Open Roads: Car Empire

Mobile-friendly 3D driving prototype built with Three.js, Vite and Capacitor. The car uses a downloaded CC BY 4.0 concept model; see `ASSETS.md` and the in-game Asset credits link for attribution and licence provenance.

## Run locally

```bash
npm install
npm run dev
```

## Build Android app

Requirements: Android Studio, Android SDK, JDK supported by the generated Gradle project.

```bash
npm run build
npx cap sync android
npx cap open android
```

In Android Studio, wait for Gradle sync, then use **Build > Generate Signed Bundle / APK > Android App Bundle** to create a signed `.aab` for Google Play. Do not commit or share your signing keystore/password.

Before Play Store submission, review the generated app icon, add accurate screenshots, test on real Android devices, provide a privacy policy and Data safety declaration that match actual app behaviour, complete content rating/store listing, and meet Google Play's current target API and testing requirements. The game remains incomplete and needs extensive device testing and production work before publishing.

## Play and test

You start at your shop. Tap the customer service button to earn ₹250 once, then tap **ड्राइव शुरू करें** (or ×). Hold GAS to drive, use ◀/▶ to steer and BRAKE to slow down or reverse. On a keyboard, use WASD or the arrow keys. Return to the shop marker and tap SHOP to reopen the panel. Money, business progress and parked vehicle state are saved locally; some unparked positions can reset on reload.

Run the driving and customer mission checks with `npm test`.

## World and driving prototype

The world boundary is 15 × 15 km (one scene unit = one metre). Only nearby 500 m chunks are kept in the scene; the winding roads, neighbourhoods and scenery are generated deterministically (the major roads still follow a connected underlying grid). Nine city, town and village centres are marked on the overview map, with four physical district landmarks per centre (markets, garages, clinics, parks, stations, schools, farms, temples and squares). Green Valley has the authored shop; the other settlements are procedurally generated blocks, not finished hand-built cities. Countryside includes fields, woodland, rocky highlands and a north–south river with road crossings. Western countryside has rolling terrain that fades to level at roads and towns; many buildings and places remain repeated simple structures.

Driving uses an arcade movement model with steering, acceleration, braking/reverse and approximate swept top-down collisions against scenery and map bounds. This is not a full 3D rigid-body/suspension engine: water physics, vehicle damage, fully simulated traffic and NPC physics are not implemented. A few simple traffic cars move on nearby roads and collide with the player. Map edges are solid. Customer service, delivery progress and money are saved locally when browser storage is available; the car returns to the shop after a reload.

Engine, wind, impact and service sounds are generated after a tap; the speaker button mutes them. Nearby landscape models are instanced, and the boulder uses the bundled KTX2 transcoder. Test visuals, sound and frame rate on an actual Android device before release.

After the first service, drive to the gold marker to start a six-checkpoint delivery route. The mission card shows distance and a relative direction arrow. Rewards are paid once per checkpoint.

On mobile, shadows and antialiasing are reduced and distant trees/rocks are culled to reduce GPU load; test performance and visual quality on target devices. Use **नई शुरुआत** in the shop to clear saved mission progress after confirmation.

### Map testing

Tap the minimap to open the 15 × 15 km world overview. It pauses driving and lists all nine settlements and their districts. Tap a settlement and confirm to fast-travel to its road for testing; this starts driving but does not instantly complete its delivery checkpoint. Close the map to resume. The map is procedural and the landmarks are simple exterior structures, not fully interactive interiors.

The streamed countryside uses textured Quaternius trees; road bends and the irregular settlement arrangement are procedural rather than hand-authored. Junctions near towns remain straight for access.

### Walking and street life
Stop the car and tap **🚶 उतरें** (or press **E**) to get out. Hold **चलें** to walk, use ◀/▶ to turn and **पीछे** to walk backwards. Return within 4.5 m of the parked car and tap **🚘 बैठें** / E to drive again. The shop also works on foot; deliveries must still be completed in the car. Fast travel returns the player to the car.

Eight nearby traffic vehicles follow different looping road routes, and six nearby pedestrians walk along the roads; the nearby actors are recycled as you move. Thirty different vehicle model files are in the traffic roster: twelve Vinish.Dev right-hand-drive/Indian-plate designs, ten Mint generic models, four Innerscene models, one Car Concept and three stylized Kayque models. Five of the Vinish cars were prepared as Indian-market-inspired vehicles, but none are licensed replicas of real Indian brands. Thirty pedestrian appearances combine fifteen animated base models with clothing tints and height variants, not 30 unique character meshes. Traffic routing, avoidance, collisions and walking are simplified arcade behaviour; NPCs do not yet have full navigation, traffic rules or physics.

The minimap is a north-up, player-centred **400 m × 400 m** local view (200 m in each direction); tap it for the full country map. The yellow marker stays on the edge when a delivery is outside the local view. Traffic checks the player's parked or moving car, walkers, and other NPC cars in both directions with conservative swept arcade colliders. Vehicles stop rather than driving through each other; they do not yet have full rigid-body crash/deformation physics. All displayed people, including the shop customer, use seven MakeHuman and eight Vinish.Dev animated base rigs and clothing/height variants; if an asset fails to load the person is hidden rather than replaced by a cartoon primitive.

### Dealership and property prototype
At the starting shop tap **ऑफिस / गैरेज**. Orange minimap squares mark the Green Valley auction, junk yard and market. A purchased stock vehicle appears near the site (cream dot on minimap): get out, approach it and press **बैठें**, then drive it into a marked bay at an owned garage. Order a ₹500 part in the office and repair it; cars outside the garage cannot be repaired or sold. To sell the current stock car, park it and exit on foot first. Stock condition and location are saved locally, as are cash, garage levels and property ownership. The auction has a fixed simulated competitor, and parts arrive instantly.

Five purple minimap squares represent purchasable houses and garages. Once purchased, approach their door **on foot** to enter a simple interior; use **बाहर जाएँ** to leave. Garage interiors show additional equipment at higher levels and have an office menu. Properties have individually usable reserved parking bays and furnished procedural interiors.

Impacts give the player's vehicle recoil, damage, sound and camera shake; struck traffic receives a simplified push and returns to its route. This is arcade collision, not detailed rigid-body deformation, traffic injury, persistent NPC damage, or a full crash simulation. Parked personal and purchased stock vehicle locations persist; unparked personal and borrowed vehicle positions can reset on reload.

### Parts catalogue
The office laptop lists 39 generic components and supplies, including engine, steering, tyre, glass, shock absorbers, springs, brakes, clutch, gearbox, paint, foam and polish. Purchases are saved as inventory. Thirty-one stock-level low-poly GLB components are bundled from Scitizia Parts 64 and a CC0 Kenney wheel is bundled; several appear on the garage shelf, alongside simplified in-code engine, steering, glass, battery and bucket props. **Shared fitting:** order parts from the laptop, park the chosen car in an owned garage bay, enter on foot, select the bay, raise the lift and choose a part under that car. Use the action button to remove a representative 3D part, walk to the bench to pick up the replacement, return to the car and install it. One stock item is consumed only when all three steps succeed. Each car tracks seven system conditions (engine, steering, tyres/brakes, windows, suspension, body/finish and battery). Main replacement parts restore their system; related components improve it partially. The full-repair kit remains available for older saves. Damage and installed items are saved per car; poorer engine/battery, steering and tyres/suspension reduce acceleration, steering and braking using simple arcade multipliers. Part choice is menu-based, followed by staged work, a tool animation and the same generic replacement components for all cars. Where the imported vehicle has a separately named compatible mesh (for example the concept car engine or some wheels), that actual mesh is moved out during removal and replaced by the shared part. Where the mesh is merged or absent, a temporary generic part represents it. This is not a real-world drivetrain simulation. Borrowed traffic vehicles and their positions still reset on reload.

### Parking and workshop prototype
Drive your personal or purchased car inside a marked bay at an owned property, stop and tap **🅿 पार्क करें**, then select that bay. You can also register a nearby car on foot. Cars stay where driven; occupied bays, owned sites and garage-level capacity are saved. Driving away releases the bay, as does selling a stock car. Borrowed traffic cars cannot be assigned a bay. The starting garage and purchased garages have workshop interiors; enter on foot, choose an occupied bay, raise the lift, approach the car and use the tools/repair menu. Work proceeds through remove, bench pickup and fit actions with visible generic parts and a tool animation; cancelling before completion does not consume parts. Arrows guide the player toward each station. Lower the lift before changing bays or leaving. Diagnosis shows the selected car's systems; parts are shared across cars but consumed for the selected vehicle. Homes provide parking and an interior but no lift.

The selected vehicle object is transferred from the exterior to the lift and restored to its saved exterior pose on exit; it is not duplicated. The hand/tool motion and repair stages are simplified. Imported models only expose some separately named components, so many repairs still use a generic representation rather than detaching the underlying baked mesh. Unparked personal/borrowed vehicle positions are not guaranteed to persist after reload. It is not a finished or production-ready Android game.

## Android build and distribution

Suggested application name: **Open Roads: Car Empire**. The Android application ID is `com.ultrahacker.carsale`. The generated launcher icon source is `assets/app-icon-source.png`, and the 512px store icon is `assets/play-store-icon.png`; run `scripts/generate-android-icons.sh` with ImageMagick to regenerate the density-specific and adaptive launcher images.

The **Build Android app** workflow (`.github/workflows/android.yml`) runs for pushes, pull requests and manual runs. It uses Node 22, JDK 21, Android SDK 36 and the Gradle wrapper; it runs tests, builds the web app, syncs Capacitor, and uploads an installable **debug APK** and a release **AAB** as workflow artifacts. An unsigned AAB is not accepted by Google Play and the debug APK is for testing only.

To get a signed release AAB, configure all four repository Actions secrets (Settings → Secrets and variables → Actions):

- `ANDROID_KEYSTORE_BASE64`: base64-encoded upload keystore file (`base64 -w 0 upload-key.jks` on Linux).
- `ANDROID_KEYSTORE_PASSWORD`: keystore password.
- `ANDROID_KEY_ALIAS`: upload key alias.
- `ANDROID_KEY_PASSWORD`: upload key password.

With no secrets, CI builds an unsigned release bundle. With only some secrets, it fails rather than silently using the wrong key. Keep the upload keystore and passwords private and backed up; do not commit them. Use the **same upload key** for updates to an existing Play app, and enroll in Google Play App Signing as appropriate. The CI workflow does not publish to Google Play, create a developer account, or verify package-name availability. Before a real release, test on physical Android devices, check asset rights and Play policies, and increment `versionCode` for every Play upload. Changing the package ID makes this a different Android app; it will not update installations under the old ID or carry over their app data.

### Firebase App Distribution (manual opt-in)

Register the Android app `com.ultrahacker.carsale` in Firebase and enable App Distribution. In GitHub **Settings → Secrets and variables → Actions**, configure:

- Secret `FIREBASE_SERVICE_ACCOUNT_JSON`: complete service-account JSON with the **Firebase App Distribution Admin** role. Do not commit it or paste it into chat.
- Variable `FIREBASE_APP_ID`: the Firebase Android App ID (`1:...:android:...`), not the package name.
- Variable `FIREBASE_TESTER_GROUPS`: comma-separated aliases of groups already created in Firebase, e.g. `qa-team`.

Go to **Actions → Build Android app → Run workflow**, select the branch and check **Upload APK to Firebase App Distribution testers**. Enter optional release notes. The workflow builds the APK and uploads it only when this box is checked; normal pushes and pull requests never distribute to testers. A service-account file is created privately in runner temporary storage and removed after upload. `google-services.json` is not required for App Distribution alone; Firebase SDK features are a separate integration. If other Firebase SDKs are added, their Android config belongs at `android/app/google-services.json` and should match the package ID.

If all four Android signing secrets listed above are set, the workflow distributes the signed release APK and also uploads it as an artifact. Otherwise it distributes a debug APK. Hosted runners generate a fresh debug key, so testers may need to uninstall a previous debug build before installing another; use the same release signing key for consistent updates. A successful upload depends on valid Firebase permissions, registered app, group aliases and signing configuration; the workflow does not publish to Google Play.
