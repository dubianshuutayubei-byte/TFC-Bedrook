# Climate service prototype

This is the first executable gameplay subsystem, deliberately implemented as a
pure module before connecting it to Minecraft events.

- Temperature model: annual mean + seasonal cycle + altitude lapse rate.
- Crop climate: separate temperature and hydration windows with wiggle ranges.
- Fauna habitat: only explicitly supplied constraints are enforced.
- Units: Celsius and normalized hydration (0..100). Rainfall remains in source
  profile units until a calibrated conversion is documented.

The seasonal curve and lapse rate are configurable approximations. They are not
claimed to reproduce TFC's full climate engine. Integration with Bedrock world
clocks, biome sampling and persistent player/block state remains a later step.

Run the automated tests with `node --test tests/*.test.mjs`.


## TFC 1.21.x 気候式の移植（追加）

- 12か月の温度係数と96日暦を用いた月間温度補間を追加。
- Z座標から緯度・南北半球を求める三角波モデルを追加。温度スケールの既定値は公式Settingsの20,000ブロック。
- SolarCalculatorの太陽天頂角・現地太陽時の変換を純粋関数として移植。
- TFCの日変動温度式、海面上・浅地下・深地下の温度補正を追加。
- 季節降水量の三角波と瞬間地下水量（0～1000）を追加。
- 日ごとのXoroshiro乱数はBedrock側と一致しないため、日変動式には乱数2値を外から渡す設計。完全なJava RNG一致は主張しない。
- 地域の年間平均温度・降水量・基底地下水を生成するRegionGenerator/ChunkData相当の地質気候フィールドはまだ未接続。


### Runtime接続

- `gameplay-runtime.js` の現在気温計算をTFC 1.21.xの月温度・緯度/半球・太陽位置・標高/地下深度補正式へ切り替えた。
- Bedrock側の日変動乱数は座標と日付から決定的に生成する。Java Xoroshiroと同じ乱数列ではない。
- 年間平均気温の供給元は現状バニラBiome familyの暫定プロファイル。TFC RegionGeneratorのtemperatureNoise/oceanicInfluenceNoiseへの接続は未完了。


### RegionGenerator気候フィールドのBedrock向け基盤

- TFC 1.21.xのtemperature/rainfall三角波ベース、coastal bias、oceanic influence、rainfall variance、海岸端でのvariance減衰を純粋関数化。
- 座標はブロックからTFC grid（128ブロック）へ変換。距離入力はTFC grid units。
- FastNoiseLite OpenSimplex2Sはまだ移植していないため、seed付きsmooth value-noise FBmで代替し、出力にnoiseModelを明記。Javaと同じ気候マップにはならない。
- `distanceToEdge` / `distanceToOcean` / `distanceToWestCoast` はRegionGenerator/Region partitionからの実測値を受け取る設計。現行runtimeはまだこの距離を供給しない。
