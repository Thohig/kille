// Tillfällig startsida tills UI:t byggs.
const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <main style="min-height:100dvh;display:grid;place-items:center;background:#14213d;color:#f6f1e7;font-family:system-ui,sans-serif">
    <div style="text-align:center">
      <h1 style="margin:0 0 .5rem">Kille</h1>
      <p style="color:#aab4c8;margin:0">Kommer snart.</p>
    </div>
  </main>`;
