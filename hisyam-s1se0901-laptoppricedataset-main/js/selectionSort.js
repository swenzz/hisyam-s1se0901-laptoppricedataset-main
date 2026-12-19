
export function selectionSort(data) {
    const n = data.length;

    for (let i = 0; i < n - 1; i++) {
        let minIndex = i;

        for (let j = i + 1; j < n; j++) {
            if (data[j].ram < data[minIndex].ram) {
                minIndex = j;
            }
        }

        if (minIndex !== i) {
            [data[i], data[minIndex]] = [data[minIndex], data[i]];
        }
    }

    return data;
}
