"""Optional offline demonstration. No reading from the ledger, files or network."""
from random import Random
from statistics import mean, median
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

# Generate monthly spending in INR, Dec 2023 through Nov 2026. Fictional only.
def examples():
    rng = Random(185)
    for profile in ("Regular", "Uneven"):
        for _ in range(50):
            salary = rng.randint(25_000, 85_000)
            fixed = salary * rng.uniform(.25, .5)
            variation = .05 if profile == "Regular" else .5
            income, spend = [], []
            for month in range(36):
                income.append(round(salary * rng.uniform(1-variation, 1+variation)))
                cost = fixed + income[-1] * rng.uniform(.10, .35)
                if rng.random() < .10:
                    cost += rng.randint(2_000, 16_000)
                spend.append(round(cost))
                if month >= 3:
                    # Every feature predates the target. Never use future income.
                    features = spend[month-3:month] + income[month-3:month]
                    yield profile, month, features, spend[month]


def main():
    data = list(examples())
    training = [(x, y) for _, month, x, y in data if month < 24]
    model = make_pipeline(StandardScaler(), Ridge(alpha=1))
    model.fit(*zip(*training))
    print("| Income pattern | Method | Test months across profiles | MAE (INR) | Mean excess (INR) |")
    print("| --- | --- | ---: | ---: | ---: |")
    for group in ("Regular", "Uneven"):
        test = [(x, y) for g, t, x, y in data if g == group and t >= 24]
        x, actual = zip(*test)
        for name, predicted in (
            ("Rolling mean", [mean(p[:3]) for p in x]),
            ("Rolling median", [median(p[:3]) for p in x]),
            ("Ridge", model.predict(x)),
        ):
            errors = [v - y for v, y in zip(predicted, actual)]
            mae = mean(map(abs, errors))
            excess = mean(max(0, e) for e in errors)
            print(f"| {group} | {name} | {len(errors)} | {mae:,.2f} | {excess:,.2f} |")


if __name__ == "__main__":
    main()
