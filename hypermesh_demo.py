import math
import time

def cross_product(o, a, b):
    # (a_x - o_x) * (b_y - o_y) - (a_y - o_y) * (b_x - o_x)
    return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

def convex_hull_monotone_chain(points):
    """
    Andrew's Monotone Chain Algorithm - O(N log N)
    Computes upper and lower convex hulls with strictly counter-clockwise order.
    """
    pts = sorted(set(points))
    if len(pts) <= 1:
        return pts

    # Lower hull
    lower = []
    for p in pts:
        while len(lower) >= 2 and cross_product(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)

    # Upper hull
    upper = []
    for p in reversed(pts):
        while len(upper) >= 2 and cross_product(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)

    return lower[:-1] + upper[:-1]

def polygon_area(hull):
    # Shoelace formula
    n = len(hull)
    area = 0.0
    for i in range(n):
        j = (i + 1) % n
        area += hull[i][0] * hull[j][1]
        area -= hull[j][0] * hull[i][1]
    return abs(area) / 2.0

def polygon_perimeter(hull):
    if len(hull) < 2:
        return 0.0
    if len(hull) == 2:
        return math.hypot(hull[1][0] - hull[0][0], hull[1][1] - hull[0][1])
    perim = 0.0
    for i in range(len(hull)):
        p1 = hull[i]
        p2 = hull[(i + 1) % len(hull)]
        perim += math.hypot(p2[0] - p1[0], p2[1] - p1[1])
    return perim

def render_ascii_grid(points, hull, width=45, height=18):
    if not points:
        print("(no points to render)\n")
        return
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)
    span_x = max_x - min_x
    span_y = max_y - min_y

    grid = [[' ' for _ in range(width)] for _ in range(height)]
    hull_set = set(hull)

    def to_grid(x, y):
        gx = width // 2 if span_x == 0 else int((x - min_x) / span_x * (width - 1))
        gy = height // 2 if span_y == 0 else int((y - min_y) / span_y * (height - 1))
        return gx, height - 1 - gy

    # Draw interior points
    for p in points:
        gx, gy = to_grid(p[0], p[1])
        if p in hull_set:
            grid[gy][gx] = 'H' # Hull vertex
        else:
            grid[gy][gx] = '.' # Interior point

    border = "+" + "-" * width + "+"
    print(border)
    for row in grid:
        print("|" + "".join(row) + "|")
    print(border)
    print("Legend: 'H' = Convex Hull Boundary Vertex, '.' = Interior Point\n")

def run():
    print("=" * 80)
    print("  PROJECT 1: HYPERMESH - COMPUTATIONAL GEOMETRY ENGINE")
    print("=" * 80)

    # Sample 2D point cloud (representing obstacle mesh or sensor cloud)
    point_cloud = [
        (2, 3), (5, 9), (8, 2), (1, 6), (9, 7), (4, 4), (6, 5), (3, 7),
        (7, 8), (5, 1), (10, 4), (2, 8), (8, 6), (4, 2), (6, 9), (0, 4),
        (11, 6), (5, 5), (3, 1), (9, 2), (7, 3), (2, 5), (10, 8), (1, 2)
    ]

    t0 = time.perf_counter()
    hull = convex_hull_monotone_chain(point_cloud)
    elapsed_us = (time.perf_counter() - t0) * 1_000_000

    area = polygon_area(hull)
    perimeter = polygon_perimeter(hull)

    print(f">> Total Input Points : {len(point_cloud)}")
    print(f">> Convex Hull Vertices: {len(hull)}")
    print(f">> Hull Polygon Area   : {area:.2f} sq units")
    print(f">> Hull Perimeter      : {perimeter:.2f} units")
    print(f">> Computation Time    : {elapsed_us:.1f} microseconds (O(N log N))\n")

    print(">> 2D Spatial Decomposition Visualization:")
    render_ascii_grid(point_cloud, hull)

    print(">> Convex Hull Perimeter Vertices (Counter-Clockwise):")
    for idx, pt in enumerate(hull, 1):
        print(f"   Vertex {idx:02d}: ({pt[0]:2d}, {pt[1]:2d})")
    print("=" * 80 + "\n")

if __name__ == "__main__":
    run()
