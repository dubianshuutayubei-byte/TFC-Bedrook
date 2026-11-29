# Bedrock ore-feature compatibility audit

Source catalogue: TerraFirmaCraft Java 1.21.x configured-feature vein profiles.

This audit is a capability classification, not a world-generation implementation.

| Source geometry | Bedrock native mapping | Status |
|---|---|---|
| Disc | `minecraft:ore_feature` blob approximation | Approximation only |
| Cluster | `minecraft:ore_feature` blob approximation | Approximation only |
| Kaolin disc | `minecraft:ore_feature` blob approximation | Approximation only |
| Pipe / dike | No exact built-in ore-feature equivalent | Unsupported exact shape |

Important constraints:

- Bedrock's built-in ore feature does not reproduce the TFC source geometry exactly.
- Java source Y must be converted explicitly to Bedrock world height or surface-relative depth.
- TFC rarity is a placement parameter, not a direct per-block probability.
- Host-rock replacement groups and weighted output choices need explicit generated coverage.
- This report does not connect any feature to chunk generation. No world-generation success is claimed.

The automated test requires all 52 source profiles to be classified and requires exact-parity count to remain zero until a validated implementation exists.
