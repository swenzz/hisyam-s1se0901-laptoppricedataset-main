
    const ramSelect = document.getElementById("ram-select");
    const inputSizeInput = document.getElementById("input-size");
    const roundsInput = document.getElementById("rounds");
    const analyzeButton = document.getElementById("analyze");
    const statusText = document.getElementById("status");
    const resultsBody = document.getElementById("results");
    const chart = document.getElementById("chart");
    let ramValues = [];
    let lastPoints = [];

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
          if (row.some(value => value.length > 0)) rows.push(row);
          row = [];
          field = "";
        } else {
          field += char;
        }
      }

      if (field.length > 0 || row.length > 0) {
        row.push(field);
        if (row.some(value => value.length > 0)) rows.push(row);
      }
      return rows;
    }

    function countIterative(values, target, length) {
      let matches = 0;
      for (let i = 0; i < length; i++) {
        if (values[i] === target) matches++;
      }
      return matches;
    }

    function countRecursive(values, target, length, index = 0) {
      if (index >= length) return 0;
      return (values[index] === target ? 1 : 0) + countRecursive(values, target, length, index + 1);
    }

    function median(values) {
      const sorted = values.slice().sort((a, b) => a - b);
      return sorted[Math.floor(sorted.length / 2)];
    }

    function measure(fn, values, target, rounds) {
      for (let i = 0; i < 3; i++) fn(values, target, values.length);
      const samples = [];
      for (let sample = 0; sample < 3; sample++) {
        let sampleRounds = rounds;
        let elapsed = 0;
        do {
          const start = performance.now();
          for (let i = 0; i < sampleRounds; i++) fn(values, target, values.length);
          elapsed = performance.now() - start;
          if (elapsed < 8) sampleRounds = Math.min(50000, sampleRounds * 2);
        } while (elapsed < 8 && sampleRounds < 50000);
        samples.push(elapsed / sampleRounds);
      }
      return median(samples);
    }

    function formatTime(value) {
      return value < 0.01 ? value.toFixed(4) : value.toFixed(3);
    }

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
      const maxTime = Math.max(0.01, ...points.flatMap(point => [point.iterative, point.recursive])) * 1.15;

      ctx.clearRect(0, 0, width, height);
      ctx.font = "12px Segoe UI, Arial, sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let i = 0; i <= 4; i++) {
        const y = top + plotHeight * i / 4;
        const value = maxTime * (4 - i) / 4;
        ctx.strokeStyle = "#e7edf3";
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(width - right, y);
        ctx.stroke();
        ctx.fillStyle = "#68778c";
        ctx.fillText(value < 0.1 ? value.toFixed(3) : value.toFixed(2), left - 8, y);
      }

      ctx.save();
      ctx.translate(14, top + plotHeight / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.fillStyle = "#45536a";
      ctx.fillText("Waktu (ms per eksekusi)", 0, 0);
      ctx.restore();

      const x = index => points.length === 1
        ? left + plotWidth / 2
        : left + plotWidth * index / (points.length - 1);
      const y = value => top + plotHeight * (1 - value / maxTime);
      const drawLine = (key, color) => {
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        points.forEach((point, index) => {
          if (index === 0) ctx.moveTo(x(index), y(point[key]));
          else ctx.lineTo(x(index), y(point[key]));
        });
        ctx.stroke();
        points.forEach((point, index) => {
          ctx.beginPath();
          ctx.arc(x(index), y(point[key]), 4, 0, Math.PI * 2);
          ctx.fill();
        });
      };

      drawLine("iterative", "#1976d2");
      drawLine("recursive", "#e47928");
      ctx.fillStyle = "#68778c";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      points.forEach((point, index) => ctx.fillText(point.size.toLocaleString("id-ID"), x(index), top + plotHeight + 10));
      ctx.fillStyle = "#45536a";
      ctx.fillText("Jumlah baris diperiksa (n)", left + plotWidth / 2, height - 15);
    }

    function runAnalysis() {
      const target = ramSelect.value;
      const parsedInputSize = Number.parseInt(inputSizeInput.value, 10);
      if (!Number.isFinite(parsedInputSize) || parsedInputSize < 1) {
        statusText.className = "status error";
        statusText.textContent = "Ukuran input harus berupa angka minimal 1 baris.";
        return;
      }

      const inputSize = Math.min(ramValues.length, parsedInputSize);
      inputSizeInput.value = String(inputSize);
      const parsedRounds = Number.parseInt(roundsInput.value, 10);
      const rounds = Number.isFinite(parsedRounds) ? Math.min(500, Math.max(5, parsedRounds)) : 50;
      roundsInput.value = String(rounds);
      analyzeButton.disabled = true;
      statusText.className = "status muted";
      statusText.textContent = "Mengukur waktu eksekusi...";

      requestAnimationFrame(() => {
        const sizes = [inputSize];
        const points = sizes.map(size => {
          const values = ramValues.slice(0, size);
          return {
            size,
            matches: countIterative(values, target, values.length),
            iterative: measure(countIterative, values, target, rounds),
            recursive: measure(countRecursive, values, target, rounds)
          };
        });

        lastPoints = points;
        resultsBody.innerHTML = points.map(point =>
          `<tr><td>${point.size.toLocaleString("id-ID")}</td><td>${point.matches.toLocaleString("id-ID")}</td><td>${formatTime(point.iterative)}</td><td>${formatTime(point.recursive)}</td></tr>`
        ).join("");
        document.getElementById("selected-ram").textContent = target;
        document.getElementById("match-count").textContent =
          countIterative(ramValues, target, ramValues.length).toLocaleString("id-ID");
        drawChart(points);
        statusText.textContent = `Analisis selesai untuk ${points.length} ukuran input. Setiap titik adalah median dari tiga pengukuran.`;
        analyzeButton.disabled = false;
      });
    }

    async function loadDataset() {
      try {
        const response = await fetch("data/laptop_price.csv");
        if (!response.ok) throw new Error(`CSV tidak dapat dimuat (HTTP ${response.status}).`);
        const rows = parseCsv(await response.text());
        const ramIndex = rows[0].indexOf("Ram");
        if (ramIndex === -1) throw new Error("Kolom Ram tidak ditemukan pada CSV.");
        ramValues = rows.slice(1).map(row => row[ramIndex]).filter(Boolean);
        if (ramValues.length === 0) throw new Error("CSV tidak memiliki baris data RAM.");

        const options = [...new Set(ramValues)].sort((a, b) => {
          const numberA = Number.parseFloat(a);
          const numberB = Number.parseFloat(b);
          return numberA - numberB || a.localeCompare(b);
        });
        ramSelect.innerHTML = options.map(value => `<option value="${value}">${value}</option>`).join("");
        if (options.includes("8GB")) ramSelect.value = "8GB";
        ramSelect.disabled = false;
        inputSizeInput.max = String(ramValues.length);
        inputSizeInput.value = String(ramValues.length);
        inputSizeInput.disabled = false;
        analyzeButton.disabled = false;
        document.getElementById("row-count").textContent = ramValues.length.toLocaleString("id-ID");
        runAnalysis();
      } catch (error) {
        statusText.className = "status error";
        statusText.textContent = `${error.message} Jalankan halaman melalui server localhost, bukan dengan membuka file langsung.`;
      }
    }

    analyzeButton.addEventListener("click", runAnalysis);
    ramSelect.addEventListener("change", runAnalysis);
    window.addEventListener("resize", () => {
      if (lastPoints.length > 0) drawChart(lastPoints);
    });

    loadDataset();
  
