## Synthetic Shipments Dataset Prompt

**Coding Agent:** `Codex`
**Model:** `gpt-5.5`

```
Act as a logistics data scientist. Generate a realistic synthetic dataset of 100 historical shipments for a global manufacturing firm (shipping from manufacturing hubs in APAC and Europe to distribution centers in North America) to evaluate the trade-offs of switching cargo from Air Freight to Ocean LCL (Less than Container Load) Freight.

Output the data as a clean, copy-pasteable CSV file with the following columns:

1. shipment_id: Unique identifier (e.g., SHP-2026-0001)
2. product_name: Descriptive product name
3. category: Industry category. Use exactly one of: 'Microchips', 'Med Devices', 'Auto Parts', 'Apparel'
4. gross_weight_kg: Total gross weight of the cargo in kilograms (range: 50 to 20,000)
5. volume_cbm: Total volume in cubic meters (range: 0.1 to 35.0)
6. cargo_value_usd: Value of the cargo in USD (range: $5,000 to $1,500,000)
7. air_freight_rate_usd_kg: Air baseline freight rate per kg (range: $3.00 to $8.50)
8. air_fuel_surcharge_usd_kg: Air fuel surcharge per kg (range: $0.40 to $1.20)
9. air_handling_fees_usd: Flat handling and terminal clearance fees for Air (range: $80 to $200)
10. ocean_lcl_rate_usd_cbm: Ocean LCL freight rate per CBM (range: $70 to $180)
11. ocean_handling_fees_usd: Flat port handling and CFS charges for Ocean (range: $120 to $250)
12. ocean_customs_fees_usd: Customs entry and bond fees for Ocean (range: $100 to $200)
13. air_transit_days: Average port-to-port and customs transit days for Air (range: 2 to 6)
14. ocean_transit_days: Average port-to-port and customs transit days for Ocean (range: 18 to 32)
15. inventory_carrying_cost_rate_pct: Annual cost of capital/carrying cost percentage (range: 10% to 22%)
16. current_channel: The historical/current channel used. Set to 'Air' or 'Ocean'

To ensure the economic trade-off analysis is realistic and demonstrates the decision logic, make sure the data adheres to these specific distribution rules:

1. Category - 'Microchips':
    - High value ($200k - $1M), low weight (50kg - 800kg), small volume (0.2 - 1.8 CBM).
    - High carrying cost rate (15% - 22%).
    - Expected Outcome: The high capital carrying cost of the 20-30 day ocean transit delay should override the direct freight savings. The true economic savings should show a LOSS (negative) if converted to Ocean. Current channel should mostly be 'Air' (Optimal).

2. Category - 'Auto Parts':
    - Moderate-to-low value ($10k - $120k), high weight (1,500kg - 15,000kg), high volume (5.0 - 25.0 CBM).
    - Low carrying cost rate (10% - 15%).
    - Expected Outcome: The massive air freight cost (driven by high chargeable weight) should dwarf the minor inventory carrying cost penalty of ocean transit. True economic savings of converting to Ocean LCL should be high. Current channel should show a mix (some historical 'Air' shipments representing high savings leakages).

3. Category - 'Apparel':
    - Bulky but low-to-moderate value ($15k - $90k), moderate weight (500kg - 4,000kg), high volume (4.0 - 20.0 CBM).
    - Expected Outcome: Bulky dimensions mean high volumetric chargeable weight on Air (1 CBM = 167 kg). These should favor Ocean LCL heavily. Current channel should mostly be 'Ocean', with a few urgent seasonal lines shipped by 'Air' (suboptimal).

4. Category - 'Med Devices':
    - Highly variable:
        - Life-saving implants/pacemakers: extremely high value ($800k - $1.5M), tiny volume, must ship Air.
        - Hospital bed accessories or MRI spares: heavy (3,000kg - 8,000kg), high volume (8 - 18 CBM), moderate value ($50k - $150k), should ship Ocean LCL.
        - Expected Outcome: Clearly demonstrate both extremes (some where Air is optimal, some where Ocean is optimal).

5. Edge Cases & Special Warnings:
    - Ensure about 5-10 shipments have a volume_cbm > 15.0 CBM (this will trigger the FCL recommendation warning).
    - Ensure a few borderline cases where the true economic savings is within +/- $1,000, representing critical threshold decisions (high breakeven buffer sensitivity).

Provide the final output file strictly as a valid CSV format with headers, containing 1000 rows. Do not truncate the data; list all 1000 rows.
```
