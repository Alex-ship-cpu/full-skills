def total(items):
    """Order total in euros: items is a list of (price, quantity)."""
    return round(sum(price * qty for price, qty in items), 1)


if __name__ == "__main__":
    print(total([(3.45, 3)]))
