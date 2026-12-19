
export function quickSort(data) {
    function sort(low, high) {
        if (low >= high) return;

        const mid = Math.floor((low + high) / 2);
        const pivot = data[mid].ram;

        let i = low;
        let j = high;

        while (i <= j) {
            while (data[i].ram < pivot) i++;
            while (data[j].ram > pivot) j--;

            if (i <= j) {
                [data[i], data[j]] = [data[j], data[i]];
                i++;
                j--;
            }
        }

        if (low < j) sort(low, j);
        if (i < high) sort(i, high);
    }

    sort(0, data.length - 1);
    return data;
}
