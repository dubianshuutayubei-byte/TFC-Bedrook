# Cultivated crop season parity audit — 2026-12-20

## Finding
The 29 cultivated crop profiles currently contain no per-crop planting, growing, or harvest season lists. The seasonal service correctly treats missing lists as unrestricted, but this important parity rule had no complete catalogue regression test.

The official TFC Field Guide distinguishes cultivated crops from wild crops: cultivated crop guidance describes farmland, optional water/support requirements, and nutrient effects; the wild-crop entry explicitly states that wild crops are mature from June through October. It does not provide per-cultivated-crop seasonal windows.

## Change
- Added a test asserting every cultivated crop remains plantable, growable, and harvestable in all 12 season slots unless future official per-crop evidence is added.
- Added a 12-month calendar mapping regression test.
- Added a June-through-October wild-crop maturity test.

## Source
Official TFC 1.21.x Field Guide source, resources/generate_book.py:
https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/resources/generate_book.py

## Validation boundary
These are Node.js tests for the source data and pure season service. They do not establish Bedrock 26.60 in-game calendar parity.
