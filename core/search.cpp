// Pathsmith — a freestanding C++17 grid search kernel.
// Costs are in tenths of a normal orthogonal move. No heap allocations,
// wall-clock input or platform imports. Each module instance owns its buffers.
namespace {
constexpr int N = 4096;
constexpr int Inf = 1000000000;
enum Mode { AStar = 0, Dijkstra = 1, Breadth = 2 };
int terrain[N];
int visits[N], path[N], seen[N], parents[N], distanceTo[N], heuristic[N];
int heap[N], indexInHeap[N], length, expanded, expense, heapSize;

int absolute(int a) { return a < 0 ? -a : a; }
int estimate(int i, int target, int width, bool diagonal) {
    int dx = absolute(i % width - target % width);
    int dy = absolute(i / width - target / width);
    return 10 * (dx + dy) - (diagonal ? 6 * (dx < dy ? dx : dy) : 0);
}
bool precedes(int a, int b) {
    int x = distanceTo[a] + heuristic[a], y = distanceTo[b] + heuristic[b];
    if (x != y) return x < y;
    if (heuristic[a] != heuristic[b]) return heuristic[a] < heuristic[b];
    return a < b;
}
void put(int i, int value) {
    heap[i] = value;
    indexInHeap[value] = i;
}
// A node has at most one live queue entry. A better path only sifts it up.
void relax(int value) {
    int i = indexInHeap[value];
    if (i < 0) i = heapSize++;
    while (i > 0) {
        int p = (i - 1) / 2;
        if (!precedes(value, heap[p])) break;
        put(i, heap[p]);
        i = p;
    }
    put(i, value);
}
int pop() {
    int result = heap[0];
    int last = heap[--heapSize], i = 0;
    while (i * 2 + 1 < heapSize) {
        int j = i * 2 + 1;
        if (j + 1 < heapSize && precedes(heap[j+1], heap[j])) ++j;
        if (!precedes(heap[j], last)) break;
        put(i, heap[j]);
        i = j;
    }
    if (heapSize) put(i, last);
    indexInHeap[result] = -2; // settled
    return result;
}
}

extern "C" {
int* cells() { return terrain; }
int* order() { return visits; }
int* discovery() { return seen; }
int* route() { return path; }
int count() { return expanded; }
int cost() { return expense; }

// Returns number of route cells, 0 when disconnected, -1 for invalid input.
int solve(int width, int height, int source, int target, int mode, int diagonal) {
    length = expanded = heapSize = 0;
    expense = -1;
    if (width < 1 || height < 1 || width > 64 || height > 64 ||
        mode < AStar || mode > Breadth || (diagonal != 0 && diagonal != 1)) return -1;
    const int size = width * height;
    if (source < 0 || target < 0 || source >= size || target >= size ||
        !terrain[source] || !terrain[target]) return -1;
    for (int i = 0; i < size; i++) {
        if (terrain[i] < 0 || terrain[i] > 9) return -1;
        distanceTo[i] = Inf;
        indexInHeap[i] = parents[i] = seen[i] = -1;
        heuristic[i] = mode == AStar ? estimate(i, target, width, diagonal != 0) : 0;
    }
    distanceTo[source] = 0;
    seen[source] = 0;
    int head = 0, tail = 0;
    if (mode == Breadth) heap[tail++] = source;
    else relax(source);
    constexpr int dx[] = {1, 0, -1, 0, 1, -1, -1, 1};
    constexpr int dy[] = {0, 1, 0, -1, 1, 1, -1, -1};
    while ((mode == Breadth ? tail - head : heapSize) > 0) {
        int node = mode == Breadth ? heap[head++] : pop();
        visits[expanded++] = node;
        if (node == target) break;
        int x = node % width, y = node / width;
        for (int j = 0; j < (diagonal ? 8 : 4); j++) {
            int nx = x + dx[j], ny = y + dy[j];
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            int dest = ny * width + nx;
            if (!terrain[dest] || indexInHeap[dest] == -2) continue;
            if (j >= 4 && (!terrain[y*width + nx] || !terrain[ny*width + x])) continue;
            int proposed = distanceTo[node] + (mode == Breadth ? 1 : (j >= 4 ? 14 : 10) * terrain[dest]);
            if (proposed >= distanceTo[dest]) continue;
            distanceTo[dest] = proposed;
            parents[dest] = node;
            if (seen[dest] < 0) seen[dest] = expanded;
            if (mode == Breadth) heap[tail++] = dest;
            else relax(dest);
        }
    }
    if (distanceTo[target] == Inf) return 0;
    expense = 0;
    for (int v = target; v != -1; v = parents[v]) {
        path[length++] = v;
        int prev = parents[v];
        if (prev != -1) {
            bool diag = prev / width != v / width && prev % width != v % width;
            expense += terrain[v] * (diag ? 14 : 10);
        }
    }
    for (int i = 0; i < length/2; i++) {
        int v = path[i];
        path[i] = path[length - i - 1];
        path[length - i - 1] = v;
    }
    return length;
}
}
