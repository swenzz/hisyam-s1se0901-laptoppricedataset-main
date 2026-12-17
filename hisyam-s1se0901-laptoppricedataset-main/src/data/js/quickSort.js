
export function quickSort(data) {
    const arr = [...data];

    function sort(low, high) {
        if (low >= high) {
            return;
        }

        const pivot = Number(arr[high].ram);
        let i = low - 1;

        for (let j = low; j < high; j++) {
            if (Number(arr[j].ram) <= pivot) {
                i++;

                [arr[i], arr[j]] = [arr[j], arr[i]];
            }
        }

        const pivotIndex = i + 1;

        [arr[pivotIndex], arr[high]] =
            [arr[high], arr[pivotIndex]];

        sort(low, pivotIndex - 1);
        sort(pivotIndex + 1, high);
    }

    sort(0, arr.length - 1);

    return arr;
}
