"""Reproducible synthetic complaint generator.

Run:  python -m ml.generate_dataset
Output: dataset/simulated_complaints.csv  (SYNTHETIC - not real complaints)

Generation method (documented for methodology page):
1. Each complaint gets a category, ward and a text built from varied templates,
   openers, optional extra sentences and occasional typos.
2. ~6% of complaints mix in a phrase from another category (ambiguous text),
   so classification is not trivially perfect.
3. Recurring-issue "bursts": ~30% of complaints come from a small set of
   ward+category+location combinations (to exercise duplicate detection).
4. SLA outcome is generated from a LATENT total resolution time:
       total = assignment_delay + work_days
       work_days = category_SLA * lognormal noise * backlog factor * priority factor
   sla_breach = (total > category SLA days).
5. LEAKAGE CONTROL: for still-open complaints `days_open` is the age at the
   snapshot, NOT the final resolution time. Resolved complaints have
   days_open = their resolution time and are EXCLUDED from SLA model training
   (a real system predicts for still-open complaints).
The label is the output of these assumed rules, so model scores on this data
measure how well a model recovers the generator, NOT real-world performance.
"""
import numpy as np
import pandas as pd

from ml.config import (CATEGORIES, CATEGORY_SLA_DAYS, CATEGORY_TO_DEPARTMENT,
                       DATASET_PATH, N_WARDS, RANDOM_SEED)

OPENERS = ["", "", "Please help. ", "Urgent: ", "Request to authorities: ", "Kindly look into this. "]
DURATIONS = ["since yesterday", "for the last two days", "for several days", "for over a week",
             "since morning", "for almost a month", "since last weekend", "for three days now"]
EXTRAS = ["", "", "", " Residents are facing a lot of difficulty.", " Children and elderly people are affected.",
          " Several neighbours have complained earlier.", " No official has visited yet.",
          " We have called the helpline but nothing happened.", " Please take action soon."]

TEMPLATES = {
    "Water Supply": [
        "No water supply in our area {d}.",
        "Tap water is not coming in our colony {d}.",
        "Very low water pressure in the pipeline {d}.",
        "The water we get from the tap is dirty and smells bad {d}.",
        "Drinking water pipeline is leaking near the main road, water is being wasted {d}.",
        "Municipal water supply timing is irregular and tanks are empty {d}.",
        "Contaminated yellowish water is coming from taps {d}.",
        "Water connection to our street has been cut off {d}.",
        "Burst water main on our lane, supply is disrupted {d}.",
    ],
    "Road & Potholes": [
        "Large potholes on the main road near our locality {d}.",
        "The road is badly damaged and vehicles are getting stuck {d}.",
        "Deep pothole on the street caused a two-wheeler accident {d}.",
        "Road surface has broken apart after repair work, very dangerous {d}.",
        "Cracks and craters on the lane make it hard to drive {d}.",
        "Road near the junction has caved in and needs resurfacing {d}.",
        "Broken road with loose gravel, people are slipping {d}.",
        "Footpath and road edge are damaged and uneven {d}.",
        "Potholes filled with mud make the road unsafe {d}.",
    ],
    "Drainage & Waterlogging": [
        "Drain is blocked and sewage water is overflowing on the street {d}.",
        "Heavy waterlogging near our residential area after rainfall {d}.",
        "Stagnant water on the road because the drainage is choked {d}.",
        "Rainwater is not draining and has entered nearby houses {d}.",
        "Open drain is clogged with garbage and smells terrible {d}.",
        "Water logging at the crossing after rain, the drainage system is blocked {d}.",
        "Sewer line is overflowing into the lane {d}.",
        "Storm water drain is broken and the street floods in every rain {d}.",
        "Manhole is overflowing with dirty water {d}.",
    ],
    "Street Lighting": [
        "Street light is not working in our lane {d}.",
        "Several streetlights are off and the road is completely dark {d}.",
        "Lamp post near the park is flickering and goes off at night {d}.",
        "No lighting on the road, it is unsafe for women at night {d}.",
        "Street lamp is broken and the wires are hanging {d}.",
        "The lights on our road stay switched off during the evening {d}.",
        "Dark stretch near the bus stop because the light is faulty {d}.",
        "Streetlight pole is damaged and the bulb is missing {d}.",
        "Whole street is in darkness, the lights have failed {d}.",
    ],
    "Waste Management": [
        "Garbage has not been collected from our street {d}.",
        "Garbage dump is overflowing near the market and stinks {d}.",
        "Waste collection vehicle did not come to our area {d}.",
        "Dustbin is full and rubbish is spread on the road {d}.",
        "Piles of trash are lying near the corner, causing bad smell {d}.",
        "Door to door waste pickup is irregular {d}.",
        "Illegal dumping of waste on the vacant plot {d}.",
        "Community bin is overflowing and stray animals are scattering the waste {d}.",
        "Solid waste is not being lifted from our lane {d}.",
    ],
}

CROSS_PHRASES = {
    "Water Supply": "Water is also affected.",
    "Road & Potholes": "The road is also damaged.",
    "Drainage & Waterlogging": "There is some water logging as well.",
    "Street Lighting": "It is dark at night too.",
    "Waste Management": "Garbage is also lying around.",
}

LOCATION_PARTS_A = ["Main Road", "Market Lane", "Temple Street", "School Road", "Park Avenue",
                    "Station Road", "Colony Gate", "Hospital Road", "Community Hall Lane", "Bus Stop"]
LOCATION_PARTS_B = ["near the community park", "near the primary school", "near the temple",
                    "near the market", "opposite the water tank", "near the crossing",
                    "behind the housing block", "near the bus stop", "near the playground"]

PRIORITY_WORDS_HIGH = ["accident", "dangerous", "unsafe", "contaminated", "burst",
                       "overflowing", "elderly", "entered nearby houses"]


def _typo(text, rng):
    if rng.random() < 0.08 and len(text) > 20:
        i = int(rng.integers(5, len(text) - 5))
        text = text[:i] + text[i + 1] + text[i] + text[i + 2:]
    return text


def _make_text(cat, rng):
    tpl = TEMPLATES[cat][int(rng.integers(len(TEMPLATES[cat])))]
    text = str(rng.choice(OPENERS)) + tpl.format(d=rng.choice(DURATIONS)) + str(rng.choice(EXTRAS))
    if rng.random() < 0.06:
        other = [c for c in CATEGORIES if c != cat]
        text += " " + CROSS_PHRASES[other[int(rng.integers(len(other)))]]
    return _typo(text.strip(), rng)


def _loc(rng):
    return f"{rng.choice(LOCATION_PARTS_A)} {rng.choice(LOCATION_PARTS_B)}"


def generate(n=1500, seed=RANDOM_SEED):
    rng = np.random.default_rng(seed)
    wards = [f"Ward {i}" for i in range(1, N_WARDS + 1)]
    dept_base_backlog = {d: int(rng.integers(8, 40)) for d in CATEGORY_TO_DEPARTMENT.values()}
    ward_weights = rng.dirichlet(np.ones(N_WARDS) * 2.0)

    bursts = [(wards[int(rng.integers(N_WARDS))], CATEGORIES[int(rng.integers(5))], _loc(rng))
              for _ in range(12)]

    rows = []
    for i in range(n):
        if rng.random() < 0.30:
            ward, cat, loc = bursts[int(rng.integers(len(bursts)))]
        else:
            ward = wards[int(rng.choice(N_WARDS, p=ward_weights))]
            cat = CATEGORIES[int(rng.integers(5))]
            loc = _loc(rng)
        dept = CATEGORY_TO_DEPARTMENT[cat]
        text = _make_text(cat, rng)

        p_high = 0.15 + 0.35 * any(w in text.lower() for w in PRIORITY_WORDS_HIGH)
        r = rng.random()
        priority = "High" if r < p_high else ("Medium" if r < p_high + 0.45 else "Low")

        backlog = int(max(0, dept_base_backlog[dept] + rng.normal(0, 8)))
        assign_delay = float(np.round(rng.exponential(0.25 + backlog / 100), 1))
        pf = {"High": 0.8, "Medium": 1.0, "Low": 1.25}[priority]
        sla = CATEGORY_SLA_DAYS[cat]
        work = sla * float(np.exp(rng.normal(-0.85, 0.55))) * (1 + backlog / 50) * pf
        total = assign_delay + work
        age = float(np.round(rng.uniform(0.5, 12), 1))

        if total <= age:
            status, days_open = "Resolved", float(np.round(total, 1))
        else:
            status = str(rng.choice(["Pending", "In Progress", "Escalated"], p=[0.4, 0.5, 0.1]))
            days_open = age
        rows.append(dict(
            complaint_id=f"SYN-{i + 1:05d}", description=text, category=cat, department=dept,
            ward=ward, location=loc, days_open=days_open, department_backlog=backlog,
            assignment_delay_days=assign_delay, priority=priority, status=status,
            sla_breach=int(total > sla), data_source="SYNTHETIC"))
    return pd.DataFrame(rows)


if __name__ == "__main__":
    df = generate()
    df.to_csv(DATASET_PATH, index=False)
    print(f"Wrote {len(df)} SYNTHETIC rows to {DATASET_PATH}")
    print(df["category"].value_counts().to_string())
    print(df["status"].value_counts().to_string())
    print("SLA breach rate (all):", round(df.sla_breach.mean(), 3))
    print("Open complaints:", int((df.status != 'Resolved').sum()),
          "| breach rate among open:", round(df[df.status != 'Resolved'].sla_breach.mean(), 3))
