import { ChartJSNodeCanvas } from "chartjs-node-canvas";
import fs from "fs";

const USERNAME = process.env.GH_USERNAME;
const TOKEN = process.env.CONTRIB_TOKEN;

if (!USERNAME || !TOKEN) {
  console.error("Faltan GH_USERNAME o CONTRIB_TOKEN como variables de entorno.");
  process.exit(1);
}

const query = `
query ($userName: String!) {
  user(login: $userName) {
    contributionsCollection {
      contributionCalendar {
        weeks {
          contributionDays {
            date
            contributionCount
          }
        }
      }
    }
  }
}`;

async function fetchContributions() {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `bearer ${TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables: { userName: USERNAME } }),
  });

  if (!res.ok) {
    throw new Error(`Error GitHub API: ${res.status} ${await res.text()}`);
  }

  const json = await res.json();
  const weeks = json.data.user.contributionsCollection.contributionCalendar.weeks;

  // Aplanamos y nos quedamos con los últimos 90 días para que el gráfico sea legible
  const days = weeks.flatMap((w) => w.contributionDays);
  return days.slice(-90);
}

async function buildChart(days) {
  const width = 900;
  const height = 300;
  const chartJSNodeCanvas = new ChartJSNodeCanvas({
    width,
    height,
    backgroundColour: "white",
  });

  const labels = days.map((d) => d.date.slice(5)); // MM-DD
  const data = days.map((d) => d.contributionCount);

  const configuration = {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Contribuciones diarias",
          data,
          borderColor: "#22376E",
          backgroundColor: "rgba(34, 55, 110, 0.15)",
          fill: true,
          tension: 0.3,
          pointRadius: 0,
          borderWidth: 2,
        },
      ],
    },
    options: {
      plugins: {
        legend: { display: false },
        title: {
          display: true,
          text: `Actividad en GitHub — últimos 90 días (${USERNAME})`,
          color: "#22376E",
          font: { size: 18 },
        },
      },
      scales: {
        x: {
          ticks: { maxTicksLimit: 12, color: "#333333" },
          grid: { display: false },
        },
        y: {
          beginAtZero: true,
          ticks: { color: "#333333" },
          grid: { color: "#eeeeee" },
        },
      },
    },
  };

  const image = await chartJSNodeCanvas.renderToBuffer(configuration);
  fs.mkdirSync("assets", { recursive: true });
  fs.writeFileSync("assets/contributions-chart.png", image);
  console.log("Gráfico generado en assets/contributions-chart.png");
}

const days = await fetchContributions();
await buildChart(days);
