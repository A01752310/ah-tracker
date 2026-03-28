/**
 * ui/metrics.js — Metrics view: performance stats calculation and rendering.
 */

import { buildTimeSeries } from '../portfolio.js';
import { state } from '../state.js';
import { renderActiveWeightsChart } from './charts.js';

export function updateMetricsUI() {
  const ts = buildTimeSeries();

  if (ts && ts.dates.length > 1) {
    const rfDaily = state.riskFreeRate / 252;
    const dailyPort = [], dailyBench = [], activeRet = [], excessRet = [];
    let hits = 0;

    for (let i = 1; i < ts.dates.length; i++) {
      const rp = (ts.port[i] / ts.port[i - 1]) - 1;
      const rb = (ts.bench[i] / ts.bench[i - 1]) - 1;
      dailyPort.push(rp); dailyBench.push(rb);
      activeRet.push(rp - rb); excessRet.push(rp - rfDaily);
      if (rp > rb) hits++;
    }

    const total = ts.port[ts.port.length - 1];
    const rendAcum = ((total / state.capital) - 1) * 100;
    const hitRatio = (hits / dailyPort.length) * 100;

    const mean = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
    const variance = (arr) => {
      const m = mean(arr);
      return arr.reduce((a, b) => a + Math.pow(b - m, 2), 0) / (arr.length - 1 || 1);
    };

    const trackingError = Math.sqrt(variance(activeRet)) * Math.sqrt(252);
    const volPort = Math.sqrt(variance(dailyPort)) * Math.sqrt(252);
    const volExcess = Math.sqrt(variance(excessRet)) * Math.sqrt(252);
    const sharpe = volExcess > 0 ? (mean(excessRet) * 252) / volExcess : 0;

    const meanBench = mean(dailyBench);
    const varBench = variance(dailyBench);
    const meanPort = mean(dailyPort);
    let cov = 0;
    for (let i = 0; i < dailyPort.length; i++) cov += (dailyPort[i] - meanPort) * (dailyBench[i] - meanBench);
    cov /= dailyPort.length - 1 || 1;
    const beta = varBench > 0 ? cov / varBench : 0;

    document.getElementById('m-rend').innerText = rendAcum.toFixed(2) + '%';
    document.getElementById('m-te').innerText = (trackingError * 100).toFixed(2) + '%';
    document.getElementById('m-sharpe').innerText = sharpe.toFixed(2);
    document.getElementById('m-hit').innerText = hitRatio.toFixed(1) + '%';
    document.getElementById('m-vol').innerText = (volPort * 100).toFixed(2) + '%';
    document.getElementById('m-beta').innerText = beta.toFixed(3);

    renderActiveWeightsChart();
  } else {
    ['m-rend', 'm-te', 'm-sharpe', 'm-hit', 'm-vol', 'm-beta'].forEach(
      (id) => { document.getElementById(id).innerText = '-'; },
    );
  }
}
