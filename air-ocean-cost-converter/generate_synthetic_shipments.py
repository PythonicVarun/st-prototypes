import csv
import random
from pathlib import Path

RNG = random.Random(20260625)
OUT = Path(__file__).with_name("synthetic_shipments.csv")
CATEGORIES = ("Microchips", "Med Devices", "Auto Parts", "Apparel")


PRODUCTS = {
    "Microchips": [
        "Advanced AI Accelerator Chips",
        "Automotive MCU Wafer Lots",
        "5G RF Module Chipsets",
        "Industrial Sensor ASICs",
        "Memory Controller ICs",
        "Power Management IC Kits",
    ],
    "Auto Parts": [
        "EV Battery Cooling Plates",
        "Brake Caliper Assemblies",
        "Transmission Gear Sets",
        "Steering Column Modules",
        "Stamped Chassis Brackets",
        "Engine Mounting Kits",
    ],
    "Apparel": [
        "Seasonal Knitwear Cartons",
        "Performance Sportswear Packs",
        "Denim Retail Assortments",
        "Insulated Jacket Cartons",
        "Footwear Accessory Bundles",
        "Uniform Program Shipments",
    ],
    "Med Devices": [
        "Implantable Pacemaker Kits",
        "Cardiac Stent Delivery Systems",
        "MRI Gradient Coil Spares",
        "Hospital Bed Actuator Sets",
        "Diagnostic Monitor Assemblies",
        "Surgical Console Spare Modules",
    ],
}


def money(value: float) -> str:
    return f"{value:.2f}"


def true_savings(row: dict) -> float:
    chargeable_weight = max(row["gross_weight_kg"], row["volume_cbm"] * 167)
    air_cost = (
        chargeable_weight
        * (row["air_freight_rate_usd_kg"] + row["air_fuel_surcharge_usd_kg"])
        + row["air_handling_fees_usd"]
    )
    ocean_cost = (
        row["volume_cbm"] * row["ocean_lcl_rate_usd_cbm"]
        + row["ocean_handling_fees_usd"]
        + row["ocean_customs_fees_usd"]
    )
    delay_days = row["ocean_transit_days"] - row["air_transit_days"]
    carrying_penalty = (
        row["cargo_value_usd"]
        * (row["inventory_carrying_cost_rate_pct"] / 100)
        * delay_days
        / 365
    )
    return air_cost - ocean_cost - carrying_penalty


def bounded(value: float, low: float, high: float) -> float:
    return min(max(value, low), high)


def base_rates() -> dict:
    return {
        "air_freight_rate_usd_kg": round(RNG.uniform(3.0, 8.5), 2),
        "air_fuel_surcharge_usd_kg": round(RNG.uniform(0.4, 1.2), 2),
        "air_handling_fees_usd": round(RNG.uniform(80, 200), 2),
        "ocean_lcl_rate_usd_cbm": round(RNG.uniform(70, 180), 2),
        "ocean_handling_fees_usd": round(RNG.uniform(120, 250), 2),
        "ocean_customs_fees_usd": round(RNG.uniform(100, 200), 2),
        "air_transit_days": RNG.randint(2, 6),
        "ocean_transit_days": RNG.randint(18, 32),
    }


def row_for_category(category: str, high_volume_slot: bool = False) -> dict:
    row = {"category": category, **base_rates()}
    if category == "Microchips":
        row.update(
            product_name=RNG.choice(PRODUCTS[category]),
            gross_weight_kg=round(RNG.uniform(50, 800), 1),
            volume_cbm=round(RNG.uniform(0.2, 1.8), 2),
            cargo_value_usd=round(RNG.uniform(200_000, 1_000_000), 2),
            inventory_carrying_cost_rate_pct=round(RNG.uniform(15, 22), 2),
            current_channel="Air" if RNG.random() < 0.9 else "Ocean",
        )
    elif category == "Auto Parts":
        row.update(
            product_name=RNG.choice(PRODUCTS[category]),
            gross_weight_kg=round(RNG.uniform(1_500, 15_000), 1),
            volume_cbm=round(
                RNG.uniform(15.2, 25.0) if high_volume_slot else RNG.uniform(5.0, 15.0),
                2,
            ),
            cargo_value_usd=round(RNG.uniform(10_000, 120_000), 2),
            inventory_carrying_cost_rate_pct=round(RNG.uniform(10, 15), 2),
            current_channel="Air" if RNG.random() < 0.42 else "Ocean",
        )
    elif category == "Apparel":
        row.update(
            product_name=RNG.choice(PRODUCTS[category]),
            gross_weight_kg=round(RNG.uniform(500, 4_000), 1),
            volume_cbm=round(
                RNG.uniform(15.2, 20.0) if high_volume_slot else RNG.uniform(4.0, 15.0),
                2,
            ),
            cargo_value_usd=round(RNG.uniform(15_000, 90_000), 2),
            inventory_carrying_cost_rate_pct=round(RNG.uniform(11, 17), 2),
            current_channel="Air" if RNG.random() < 0.15 else "Ocean",
        )
    else:
        implant = RNG.random() < 0.48
        if implant:
            row.update(
                product_name=RNG.choice(PRODUCTS[category][:2]),
                gross_weight_kg=round(RNG.uniform(50, 700), 1),
                volume_cbm=round(RNG.uniform(0.1, 1.5), 2),
                cargo_value_usd=round(RNG.uniform(800_000, 1_500_000), 2),
                inventory_carrying_cost_rate_pct=round(RNG.uniform(15, 22), 2),
                current_channel="Air" if RNG.random() < 0.94 else "Ocean",
            )
        else:
            row.update(
                product_name=RNG.choice(PRODUCTS[category][2:]),
                gross_weight_kg=round(RNG.uniform(3_000, 8_000), 1),
                volume_cbm=round(
                    RNG.uniform(15.2, 18.0)
                    if high_volume_slot
                    else RNG.uniform(8.0, 15.0),
                    2,
                ),
                cargo_value_usd=round(RNG.uniform(50_000, 150_000), 2),
                inventory_carrying_cost_rate_pct=round(RNG.uniform(10, 16), 2),
                current_channel="Air" if RNG.random() < 0.28 else "Ocean",
            )
    return row


def borderline_microchip(target: float) -> dict:
    row = row_for_category("Microchips")
    row.update(
        gross_weight_kg=round(RNG.uniform(650, 800), 1),
        volume_cbm=round(RNG.uniform(1.2, 1.8), 2),
        air_freight_rate_usd_kg=round(RNG.uniform(6.8, 8.5), 2),
        air_fuel_surcharge_usd_kg=round(RNG.uniform(0.9, 1.2), 2),
        cargo_value_usd=500_000,
        inventory_carrying_cost_rate_pct=round(RNG.uniform(15, 18), 2),
        ocean_transit_days=RNG.randint(24, 32),
        air_transit_days=RNG.randint(2, 4),
        current_channel="Air",
    )
    chargeable_weight = max(row["gross_weight_kg"], row["volume_cbm"] * 167)
    air_cost = (
        chargeable_weight
        * (row["air_freight_rate_usd_kg"] + row["air_fuel_surcharge_usd_kg"])
        + row["air_handling_fees_usd"]
    )
    ocean_cost = (
        row["volume_cbm"] * row["ocean_lcl_rate_usd_cbm"]
        + row["ocean_handling_fees_usd"]
        + row["ocean_customs_fees_usd"]
    )
    delay_days = row["ocean_transit_days"] - row["air_transit_days"]
    needed_value = (
        (air_cost - ocean_cost - target)
        * 365
        / ((row["inventory_carrying_cost_rate_pct"] / 100) * delay_days)
    )
    row["cargo_value_usd"] = round(bounded(needed_value, 200_000, 1_000_000), 2)
    return row


def build_rows() -> list[dict]:
    category_plan = (
        ["Microchips"] * 250
        + ["Auto Parts"] * 300
        + ["Apparel"] * 250
        + ["Med Devices"] * 200
    )
    RNG.shuffle(category_plan)

    high_volume_indices = set(RNG.sample(range(1000), 8))
    rows = [
        row_for_category(category, idx in high_volume_indices)
        for idx, category in enumerate(category_plan)
    ]

    targets = [-800, -450, -120, 150, 375, 620, 850, -980]
    microchip_indices = [
        i for i, row in enumerate(rows) if row["category"] == "Microchips"
    ]
    for index, target in zip(microchip_indices[: len(targets)], targets):
        rows[index] = borderline_microchip(target)

    for idx, row in enumerate(rows, start=1):
        row["shipment_id"] = f"SHP-2026-{idx:04d}"

    return rows


def validate(rows: list[dict]) -> None:
    assert len(rows) == 1000
    assert len({row["shipment_id"] for row in rows}) == 1000
    assert set(row["category"] for row in rows) == set(CATEGORIES)
    assert 5 <= sum(row["volume_cbm"] > 15.0 for row in rows) <= 10
    borderline = sum(abs(true_savings(row)) <= 1000 for row in rows)
    assert borderline >= 5
    for row in rows:
        assert 50 <= row["gross_weight_kg"] <= 20_000
        assert 0.1 <= row["volume_cbm"] <= 35.0
        assert 5_000 <= row["cargo_value_usd"] <= 1_500_000
        assert 3.0 <= row["air_freight_rate_usd_kg"] <= 8.5
        assert 0.4 <= row["air_fuel_surcharge_usd_kg"] <= 1.2
        assert 80 <= row["air_handling_fees_usd"] <= 200
        assert 70 <= row["ocean_lcl_rate_usd_cbm"] <= 180
        assert 120 <= row["ocean_handling_fees_usd"] <= 250
        assert 100 <= row["ocean_customs_fees_usd"] <= 200
        assert 2 <= row["air_transit_days"] <= 6
        assert 18 <= row["ocean_transit_days"] <= 32
        assert 10 <= row["inventory_carrying_cost_rate_pct"] <= 22
        assert row["current_channel"] in {"Air", "Ocean"}


def main() -> None:
    rows = build_rows()
    validate(rows)
    columns = [
        "shipment_id",
        "product_name",
        "category",
        "gross_weight_kg",
        "volume_cbm",
        "cargo_value_usd",
        "air_freight_rate_usd_kg",
        "air_fuel_surcharge_usd_kg",
        "air_handling_fees_usd",
        "ocean_lcl_rate_usd_cbm",
        "ocean_handling_fees_usd",
        "ocean_customs_fees_usd",
        "air_transit_days",
        "ocean_transit_days",
        "inventory_carrying_cost_rate_pct",
        "current_channel",
    ]
    with OUT.open("w", newline="") as csvfile:
        writer = csv.DictWriter(csvfile, fieldnames=columns)
        writer.writeheader()
        for row in rows:
            writer.writerow(
                {
                    **row,
                    "gross_weight_kg": f"{row['gross_weight_kg']:.1f}",
                    "volume_cbm": f"{row['volume_cbm']:.2f}",
                    "cargo_value_usd": money(row["cargo_value_usd"]),
                    "air_freight_rate_usd_kg": money(row["air_freight_rate_usd_kg"]),
                    "air_fuel_surcharge_usd_kg": money(
                        row["air_fuel_surcharge_usd_kg"]
                    ),
                    "air_handling_fees_usd": money(row["air_handling_fees_usd"]),
                    "ocean_lcl_rate_usd_cbm": money(row["ocean_lcl_rate_usd_cbm"]),
                    "ocean_handling_fees_usd": money(row["ocean_handling_fees_usd"]),
                    "ocean_customs_fees_usd": money(row["ocean_customs_fees_usd"]),
                    "inventory_carrying_cost_rate_pct": money(
                        row["inventory_carrying_cost_rate_pct"]
                    ),
                }
            )


if __name__ == "__main__":
    main()
