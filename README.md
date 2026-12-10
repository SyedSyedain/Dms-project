# Course Prerequisite Dependency Explorer

*Visualizing Academic Dependencies Through Graph Theory*

A Discrete Mathematical Structures (DMS) project.

## Problem statement

University courses depend on one another: Data Structures needs Introduction to Programming, Algorithms needs both Data Structures and Discrete Mathematics, and so on. As the number of courses grows it becomes hard to see which courses must come first, in what order they can all be completed, and whether the rules contradict each other (a circular prerequisite). This project models the curriculum as a directed graph and answers those questions with graph algorithms.

## Objectives

1. Model courses and prerequisites as a directed graph and draw it.
2. Produce a valid course completion order using topological sorting.
3. Detect circular prerequisite dependencies and name the courses involved.
4. Let students add and remove courses and prerequisites and see the results update.
5. Explain the underlying DMS concepts in plain language.

## DMS concepts used

| Concept | Meaning | In this application |
| --- | --- | --- |
| Directed graph `G = (V, E)` | A set of vertices and ordered pairs of vertices | The whole curriculum |
| Vertex | An element of `V` | A course |
| Directed edge | An ordered pair `(A, B)` | A is a prerequisite of B, drawn `A → B` |
| Indegree | Number of edges entering a vertex | Number of direct prerequisites |
| Directed Acyclic Graph (DAG) | A directed graph with no directed cycle | A curriculum that can actually be completed |
| Topological ordering | A linear order where `A` precedes `B` for every edge `(A, B)` | A valid study plan |
| Cycle | A path that returns to its starting vertex | A circular prerequisite |
| Graph traversal | Visiting vertices by following edges (BFS, DFS) | Cycle detection and prerequisite chains |
| Partial order | A DAG's reachability relation (reflexive closure) is antisymmetric and transitive | "Must be completed before" |

## Algorithms implemented

All of these are in [`script.js`](script.js), written from scratch.

### 1. Kahn's algorithm (topological sorting), `kahnSort`

```
compute indegree of every vertex
queue := all vertices with indegree 0
order := empty list
while queue is not empty:
    v := remove front of queue
    append v to order
    for each edge (v, w):
        indegree[w] := indegree[w] - 1
        if indegree[w] = 0: add w to queue
if |order| = |V|: order is a topological ordering
else: the graph has a cycle
```

Time `O(V + E)`, space `O(V + E)`.

**Why the order is valid:** a vertex enters the queue only when its indegree is 0, which happens only after every one of its predecessors has been removed. So every prerequisite appears earlier in the order.

### 2. Depth-first search with three colours (cycle detection), `findCycle`

Each vertex is white (unvisited), grey (on the current path) or black (finished). An edge from the current vertex to a **grey** vertex closes a loop, and the loop is read directly off the current path. Time `O(V + E)`.

### 3. Breadth-first search (traversal)

- `reachable`: all direct and indirect prerequisites of a course, and all courses it unlocks.
- `findPath`: before adding an edge `A → B`, checks for an existing path `B → A`. If there is one, the new edge would create a cycle, so it is rejected and the cycle is shown.
- `verticesOnCycles`: a vertex lies on a cycle if it can reach itself.

### 4. Layered drawing, `computeLevels` and `layoutGraph`

A course's level is the length of the longest prerequisite chain leading to it. Courses are drawn in columns by level (rows on a phone), and reordered within a column to reduce edge crossings. The same levels give the "stages" of courses that can be taken together.

## How to use

The five numbered tabs under the statistics are the whole user flow. The graph stays beside them and updates as you work.

| Tab | What you do there |
| --- | --- |
| 1. Explore | Click a course to see its prerequisite chain and what it unlocks. Remove the course or one of its links. |
| 2. Add courses | Add a course with any number of prerequisites, or link two existing courses. The full course list is below the graph. |
| 3. Study order | Read the topological order by stage, or press **Start walkthrough** to watch Kahn's algorithm on the graph one step at a time. |
| 4. Cycle check | See whether the graph is a DAG. If it is not, press a button to remove one link of the loop. |
| 5. Learn | Definitions of the DMS concepts and the steps of Kahn's algorithm. |

**Undo**, **Load Cycle Example** and **Reset Graph** are always in the header.

## Features

- SVG graph with arrows; separate styles for courses with no prerequisites, intermediate, final-level and cyclic courses
- Step-by-step walkthrough of Kahn's algorithm, showing the queue and the placed courses on the graph
- Validation: empty name or code, duplicate code, self-prerequisite, duplicate edge, cycle-creating edge
- Live statistics, topological order, cycle report and trace table
- Cycle demonstration mode and one-click restore of the sample data
- Responsive layout for laptop and phone screens

## Technology stack

HTML5, CSS3, vanilla JavaScript and SVG. No frameworks, libraries, server, database or network access.

| File | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `style.css` | Styling and responsive layout |
| `script.js` | Graph algorithms, validation, layout and interface |
| `README.md` | Documentation |

## How to run

1. Download or clone the repository:

```bash
git clone https://github.com/SyedSyedain/Dms-project.git
```

2. Open `index.html` in any modern browser (Chrome, Edge, Firefox or Safari).

Changes are kept only while the page is open; reloading brings back the sample data.

## Sample dataset

| Code | Course | Prerequisites |
| --- | --- | --- |
| CS101 | Introduction to Programming | none |
| CS201 | Data Structures | CS101 |
| MA201 | Discrete Mathematics | none |
| CS301 | Design and Analysis of Algorithms | CS201, MA201 |
| CS202 | Database Management Systems | CS101 |
| CS302 | Operating Systems | CS201, CS202 |
| CS303 | Computer Networks | CS202 |
| CS401 | Artificial Intelligence | CS301, MA201 |

## Sample test cases and expected outcomes

Start each case from the sample data (press **Reset Graph**), except case 9.

| # | Action | Expected outcome |
| --- | --- | --- |
| 1 | Open the application | 8 courses, 9 edges, 2 with no prerequisites, DAG: Yes. Order: CS101, MA201, CS201, CS202, CS301, CS302, CS303, CS401 |
| 2 | Add "Machine Learning", CS402, prerequisites CS401 and MA201 | 9 courses, 11 edges, CS402 last in the order |
| 3 | Add a course with an empty name | "Enter a course name." |
| 4 | Add a course with code `cs101` | Rejected as a duplicate code |
| 5 | In **Add courses**, link CS101 to CS101 | "A course cannot be its own prerequisite." |
| 6 | Add edge CS401 to CS101 | Rejected: cycle CS101 → CS201 → CS301 → CS401 → CS101 |
| 7 | Remove CS301 | 7 courses, 6 edges. Order: CS101, MA201, CS201, CS202, CS401, CS302, CS303 |
| 8 | Press **Load Cycle Example** | DAG: No, cycle A → B → C → A, empty initial queue, no topological order |
| 9 | In the cycle example, press **Remove A → B** on the Cycle check tab | DAG: Yes. Order: B, C, A |
| 10 | On the **Add courses** tab, press **Remove all** | 0 courses, 0 edges, DAG: Yes (trivially), empty-graph message |
| 11 | Press **Reset Graph** | The original 8 courses and 9 edges return |
| 12 | On **Study order**, press **Start walkthrough**, then **Next step** | Queue starts as CS101, MA201. Step 1 takes CS101, and CS201 and CS202 join the queue |

## Conclusion

A course curriculum is naturally a directed graph. It can be completed if and only if that graph is acyclic, and in that case a topological sort gives a valid study order. The project shows this equivalence working on live data: Kahn's algorithm builds the order, depth-first search explains why an order is impossible when it is, and breadth-first search reveals each course's chain of dependencies. The same method applies to build systems, task scheduling and package dependency management.

---

## Presentation script (about 2 minutes)

> Our project is the Course Prerequisite Dependency Explorer. We model every course as a vertex and every prerequisite as a directed edge, so A → B means A must be completed before B.
>
> Here is the sample curriculum: 8 vertices and 9 edges. CS101 and MA201 have indegree zero, so a student can start with them.
>
> To find a study order we use Kahn's algorithm. It puts all indegree-zero courses in a queue, removes them one at a time, and lowers the indegree of the courses that depend on them. The table on screen shows every step on this graph.
>
> A valid order exists only if the graph is a DAG. If I load the cycle example, A needs C, B needs A and C needs B. No vertex has indegree zero, the queue is empty from the start, and no order is possible. Depth-first search identifies the exact loop.
>
> If I remove one edge of the loop, the graph becomes a DAG again and the order appears immediately.

**Suggested demo:** (1) click CS301 to trace its chain, (2) try linking CS401 to CS101 and show that it is rejected, (3) step through the study order, (4) load the cycle example, then break the loop.

## Viva questions and answers

**1. What is a DAG?**
A directed graph with no directed cycle.

**2. When does a topological ordering exist?**
If and only if the graph is a DAG. If there is a cycle, each vertex on it would have to come before itself. If there is no cycle, a finite graph always has a vertex of indegree 0, and removing such vertices one by one orders the whole graph.

**3. Is the topological order unique?**
Not necessarily. CS101 and MA201 can be swapped. It is unique only when the queue never holds more than one vertex, which means consecutive vertices in the order are joined by edges (a Hamiltonian path).

**4. What is indegree?**
The number of incoming edges. The sum of all indegrees equals the number of edges (9 in the sample).

**5. How does Kahn's algorithm detect a cycle?**
If the queue empties before all vertices are output, the remaining vertices each still have a predecessor among themselves, so there is a cycle. Some of those vertices may only be downstream of the cycle, which is why we also use DFS to name the loop itself.

**6. What is the time complexity?**
`O(V + E)` for both Kahn's algorithm and DFS, because each vertex and edge is handled once. (Finding *every* vertex on a cycle runs one BFS per vertex, `O(V(V + E))`.)

**7. Why use a queue? Could we use a stack?**
Any container of indegree-zero vertices gives a valid order. A queue processes courses level by level, which matches how semesters work.

**8. Difference between BFS and DFS?**
BFS explores level by level using a queue. DFS follows one path as deep as possible using recursion or a stack. DFS suits cycle detection because the current path is available.

**9. Why is the prerequisite relation a partial order?**
"Is a prerequisite of, directly or indirectly, or is the same course" is reflexive, antisymmetric (because there are no cycles) and transitive. Some pairs, such as CS303 and MA201, are not comparable. A topological sort extends it to a total order.

**10. Can a new course create a cycle?**
Not when it is first added, because it has only incoming edges. Only adding an edge between existing courses can create one, and the application checks for that.

**11. Is a stage the same as a semester?**
A stage groups courses by the longest prerequisite chain before them. It gives the minimum number of terms needed if there is no limit on courses per term.
