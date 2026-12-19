
import { selectionSort } from "./selectionSort.js";
import { quickSort } from "./quickSort.js";

const ramSelect = document.getElementById("ram-select");
const inputSizeInput = document.getElementById("input-size");
const roundsInput = document.getElementById("rounds");
const analyzeButton = document.getElementById("analyze");
const statusText = document.getElementById("status");
const resultsBody = document.getElementById("results");
const chart = document.getElementById("chart");

const rowCount = document.getElementById("row-count");
const selectedRam = document.getElementById("selected-ram");
const matchCount = document.getElementById("match-count");

let laptops = [];
let lastPoints = [];

// buat baca CSV
function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;

    for (let i = 0; i < text.length; i++) {
        const char = text[i];

        if (quoted) {
            if (char === '"' && text[i + 1] === '"') {
                field += '"';
                i++;
            } else if (char === '"') {
                quoted = false;
            } else {
                field += char;
            }
        } else if (char === '"' && field.length === 0) {
            quoted = true;
        } else if (char === ",") {
            row.push(field);
            field = "";
        } else if (char === "\n" || char === "\r") {
            if (char === "\r" && text[i + 1] === "\n") i++;

            row.push(field);

            if (row.some(value => value.trim() !== "")) {
                rows.push(row);
            }

            row = [];
            field = "";
        } else {
            field += char;
        }
    }

    if (field.length > 0 || row.length > 0) {
        row.push(field);

        if (row.some(value => value.trim() !== "")) {
            rows.push(row);
        }
    }

    return rows;
}

// Mengubah baris CSV menjadi objek laptop
function convertCsvToLaptops(rows) {
    const headers = rows[0].map(value => value.trim().replace(/^\uFEFF/, ""));

    const ramIndex = headers.indexOf("Ram");
    const companyIndex = headers.indexOf("Company");
    const productIndex = headers.indexOf("Product");
    const priceIndex = headers.indexOf("Price_euros");

    if (ramIndex === -1) {
        throw new Error("Kolom Ram tidak ditemukan dalam CSV.");
    }

    return rows.slice(1)
        .filter(row => row[ramIndex])
        .map(row => ({
            brand: companyIndex >= 0 ? row[companyIndex] : "-",
            model: productIndex >= 0 ? row[productIndex] : "-",
            ram: Number.parseFloat(row[ramIndex]),
            originalRam: row[ramIndex],
            price: priceIndex >= 0 ? row[priceIndex] : "-"
        }))
        .filter(laptop => Number.isFinite(laptop.ram));
}

// Median tiga nilai tanpa menggunakan fungsi sort bawaan
function medianThree(a, b, c) {
    return a + b + c - Math.min(a, b, c) - Math.max(a, b, c);
}

// Mengukur waktu algoritma
function measure(algorithm, data, rounds) {
    const samples = [];

    // Tiga kali pengukuran
    for (let sample = 0; sample < 3; sample++) {
        let elapsed = 0;

        for (let i = 0; i < rounds; i++) {
            // Salinan data dibuat sebelum timer dimulai
            const workingData = data.slice();

            const start = performance.now();
            algorithm(workingData);
            elapsed += performance.now() - start;
        }

        samples.push(elapsed / rounds);
    }

    return medianThree(samples[0], samples[1], samples[2]);
}

function formatTime(value) {
    return value < 0.01
        ? value.toFixed(4)
        : value.toFixed(3);
}

// gambar grafik
function drawChart(points) {
    const rect = chart.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;

    chart.width = Math.max(1, Math.round(rect.width * ratio));
    chart.height = Math.max(1, Math.round(rect.height * ratio));

    const ctx = chart.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    const width = rect.width;
    const height = rect.height;

    const left = 58;
    const right = 18;
    const top = 18;
    const bottom = 44;

    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;

    const maxTime = Math.max(
        0.01,
        ...points.flatMap(point => [
            point.selection,
            point.quick
        ])
    ) * 1.15;

    ctx.clearRect(0, 0, width, height);
    ctx.font = "12px Segoe UI, Arial, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    // Garis grafik
    for (let i = 0; i <= 4; i++) {
        const y = top + plotHeight * i / 4;
        const value = maxTime * (4 - i) / 4;

        ctx.strokeStyle = "#e7edf3";
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(width - right, y);
        ctx.stroke();

        ctx.fillStyle = "#68778c";
        ctx.fillText(
            value.toFixed(3),
            left - 8,
            y
        );
    }

    // sumbu Y
    ctx.save();
    ctx.translate(14, top + plotHeight / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.fillStyle = "#45536a";
    ctx.fillText("Waktu eksekusi (ms)", 0, 0);
    ctx.restore();

    const x = index => points.length === 1
        ? left + plotWidth / 2
        : left + plotWidth * index / (points.length - 1);

    const y = value => top + plotHeight * (1 - value / maxTime);

    function drawLine(key, color) {
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();

        points.forEach((point, index) => {
            if (index === 0) {
                ctx.moveTo(x(index), y(point[key]));
            } else {
                ctx.lineTo(x(index), y(point[key]));
            }
        });

        ctx.stroke();

        points.forEach((point, index) => {
            ctx.beginPath();
            ctx.arc(x(index), y(point[key]), 4, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    drawLine("selection", "#1976d2");
    drawLine("quick", "#e47928");

    ctx.fillStyle = "#68778c";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";

    points.forEach((point, index) => {
        ctx.fillText(
            point.size.toLocaleString("id-ID"),
            x(index),
            top + plotHeight + 10
        );
    });

    ctx.fillStyle = "#45536a";
    ctx.fillText(
        "Jumlah data (n)",
        left + plotWidth / 2,
        height - 15
    );
}

// hasil benchmark
function runAnalysis() {
    const parsedInputSize = Number.parseInt(inputSizeInput.value, 10);

    if (!Number.isFinite(parsedInputSize) || parsedInputSize < 1) {
        statusText.className = "status error";
        statusText.textContent = "Ukuran input minimal 1 baris.";
        return;
    }

    const inputSize = Math.min(parsedInputSize, laptops.length);
    inputSizeInput.value = String(inputSize);

    const parsedRounds = Number.parseInt(roundsInput.value, 10);
    const rounds = Number.isFinite(parsedRounds)
        ? Math.min(10, Math.max(1, parsedRounds))
        : 3;

    roundsInput.value = String(rounds);

    analyzeButton.disabled = true;
    statusText.className = "status muted";
    statusText.textContent = "Mengukur waktu eksekusi algoritma...";

    requestAnimationFrame(() => {
        try {
            const fractions = [0.1, 0.25, 0.5, 0.75, 1];

            const sizes = [
                ...new Set(
                    fractions.map(fraction =>
                        Math.max(1, Math.ceil(inputSize * fraction))
                    )
                )
            ].sort((a, b) => a - b);

            const points = sizes.map(size => {
                const data = laptops.slice(0, size);

                return {
                    size,
                    selection: measure(selectionSort, data, rounds),
                    quick: measure(quickSort, data, rounds)
                };
            });

            lastPoints = points;

            // hitung jumlah ram yang dipilih
            const target = ramSelect.value;
            const matches = laptops.filter(
                laptop => laptop.originalRam === target
            ).length;

            selectedRam.textContent = target;
            matchCount.textContent = matches.toLocaleString("id-ID");

            // masukkan hasil ke tabel
            resultsBody.innerHTML = points.map(point => `
                <tr>
                    <td>${point.size.toLocaleString("id-ID")}</td>
                    <td>${formatTime(point.selection)}</td>
                    <td>${formatTime(point.quick)}</td>
                </tr>
            `).join("");

            // bikin grafik
            drawChart(points);

            statusText.textContent =
                `Analisis selesai untuk ${points.length} ukuran input. ` +
                `Setiap titik merupakan median dari tiga pengukuran.`;

            statusText.className = "status muted";

        } catch (error) {
            statusText.className = "status error";
            statusText.textContent = `Terjadi kesalahan: ${error.message}`;
        } finally {
            analyzeButton.disabled = false;
        }
    });
}

// muat dataset
async function loadDataset() {
    try {
        statusText.textContent = "Memuat dataset CSV...";

        const response = await fetch("data/laptop_price.csv");

        if (!response.ok) {
            throw new Error(`CSV gagal dimuat: HTTP ${response.status}`);
        }

        const csvText = await response.text();
        const rows = parseCsv(csvText);

        if (rows.length < 2) {
            throw new Error("Dataset CSV kosong.");
        }

        laptops = convertCsvToLaptops(rows);

        if (laptops.length === 0) {
            throw new Error("Tidak ada data laptop yang valid.");
        }

        // isi pilihan RAM
        const ramOptions = [
            ...new Set(laptops.map(laptop => laptop.originalRam))
        ].sort((a, b) => {
            return Number.parseFloat(a) - Number.parseFloat(b);
        });

        ramSelect.innerHTML = ramOptions.map(ram =>
            `<option value="${ram}">${ram}</option>`
        ).join("");

        if (ramOptions.includes("8GB")) {
            ramSelect.value = "8GB";
        }

        rowCount.textContent = laptops.length.toLocaleString("id-ID");

        inputSizeInput.max = String(laptops.length);
        inputSizeInput.value = String(laptops.length);

        ramSelect.disabled = false;
        inputSizeInput.disabled = false;
        analyzeButton.disabled = false;

        runAnalysis();

    } catch (error) {
        statusText.className = "status error";
        statusText.textContent =
            `${error.message} Pastikan Live Server aktif dan lokasi CSV benar.`;
    }
}

analyzeButton.addEventListener("click", runAnalysis);

ramSelect.addEventListener("change", () => {
    const matches = laptops.filter(
        laptop => laptop.originalRam === ramSelect.value
    ).length;

    selectedRam.textContent = ramSelect.value;
    matchCount.textContent = matches.toLocaleString("id-ID");
});

window.addEventListener("resize", () => {
    if (lastPoints.length > 0) {
        drawChart(lastPoints);
    }
});

loadDataset();
