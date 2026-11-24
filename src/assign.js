const MIN_REPEAT_DISTANCE = 15; // images between two uses of the same comic
const REPEAT_PENALTY = 0.025; // how much better a repeat has to be than something new (scores are usually around 0.15)

function bestUniqueAssignment(scores, columnCount) { // hungarian algorithm, gets highest total score where each comic is used at most once
    const rowCount = scores.length;
    const rowPotential = new Array(rowCount + 1).fill(0);
    const columnPotential = new Array(columnCount + 1).fill(0);
    const rowOfColumn = new Array(columnCount + 1).fill(0); // 0 is empty, so everything here starts at 1 (sorry)
    const previousColumn = new Array(columnCount + 1).fill(0);

    for (let row = 1; row <= rowCount; row++) {
        const cheapest = new Array(columnCount + 1).fill(Infinity);
        const visited = new Array(columnCount + 1).fill(false);
        let column = 0;
        rowOfColumn[0] = row;

        do { // keep going until we hit a column that nobody has
            visited[column] = true;
            const currentRow = rowOfColumn[column];
            let delta = Infinity;
            let nextColumn = 0;

            for (let j = 1; j <= columnCount; j++) {
                if (visited[j]) continue;

                const cost = -(scores[currentRow - 1].get(j - 1) || 0) - rowPotential[currentRow] - columnPotential[j]; // negative bc it minimizes
                if (cost < cheapest[j]) {
                    cheapest[j] = cost;
                    previousColumn[j] = column;
                }
                if (cheapest[j] < delta) {
                    delta = cheapest[j];
                    nextColumn = j;
                }
            }

            for (let j = 0; j <= columnCount; j++) {
                if (visited[j]) {
                    rowPotential[rowOfColumn[j]] += delta;
                    columnPotential[j] -= delta;
                } else {
                    cheapest[j] -= delta;
                }
            }

            column = nextColumn;
        } while (rowOfColumn[column] !== 0);

        while (column !== 0) { // go back and shift everyone over
            rowOfColumn[column] = rowOfColumn[previousColumn[column]];
            column = previousColumn[column];
        }
    }

    const assignment = new Array(rowCount).fill(-1);
    for (let j = 1; j <= columnCount; j++) {
        const row = rowOfColumn[j] - 1;
        if (row >= 0 && scores[row].has(j - 1)) assignment[row] = j - 1; // if they don't match at all its basically unassigned
    }
    return assignment;
}

function addRepeats(scores, assignment) { // swap in repeats if they're far apart and worth it
    const uses = new Map(); // comic -> images that use it
    assignment.forEach((column, i) => { if (column >= 0) uses.set(column, [i]); });

    const value = (i, column) => { // score of comic for this image minus penalty for every other time it's used
        if (column < 0) return 0;
        let total = scores[i].get(column);
        for (const other of uses.get(column) || []) {
            if (other === i) continue;
            const distance = Math.abs(other - i);
            if (distance < MIN_REPEAT_DISTANCE) return -Infinity; // too close
            total -= REPEAT_PENALTY * (1 + MIN_REPEAT_DISTANCE / distance);
        }
        return total;
    };

    let changed = true;
    while (changed) { // total goes up every time so this one actually does end
        changed = false;

        for (let i = 0; i < assignment.length; i++) {
            let best = assignment[i];
            let bestValue = value(i, best);

            for (const [column, score] of scores[i]) {
                if (score <= bestValue) break; // sorted, so nothing after this is better
                const newValue = value(i, column);
                if (newValue > bestValue + 1e-9) {
                    best = column;
                    bestValue = newValue;
                }
            }

            if (best === assignment[i]) continue;

            if (assignment[i] >= 0) uses.set(assignment[i], uses.get(assignment[i]).filter((other) => other !== i));
            uses.set(best, [...(uses.get(best) || []), i]);
            assignment[i] = best;
            changed = true;
        }
    }
}

export function assignComics(matches) { // pick a comic for every image so that the whole page matches as well as possible
    const comics = [];
    const columns = new Map(); // comic number -> column

    const scores = matches.map((ranked) => new Map(ranked.map(({ comic, score }) => {
        if (!columns.has(comic.num)) {
            columns.set(comic.num, comics.length);
            comics.push(comic);
        }
        return [columns.get(comic.num), score];
    })));

    const assignment = bestUniqueAssignment(scores, Math.max(comics.length, matches.length)); // needs at least one column per image or it never ends
    addRepeats(scores, assignment);

    return assignment.map((column) => comics[column]); // undefined if nothing matched
}
