// Small arithmetic grammar shared by Calculator and offline Spotlight.
export function calculate(text) {
  const source = text.replace(/[\s,，]/g, '').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  if (!source || source.length > 150) return null;
  let pos = 0;
  function atom() {
    if (source[pos] === '-') { pos++; return -atom(); }
    if (source[pos] === '+') { pos++; return atom(); }
    if (source[pos] === '(') {
      pos++;
      const result = sum();
      return source[pos++] === ')' ? result : NaN;
    }
    const match = source.slice(pos).match(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i);
    if (!match) return NaN;
    pos += match[0].length;
    return Number(match[0]);
  }
  function product() {
    let value = atom();
    while (['*','/'].includes(source[pos])) {
      const op = source[pos++];
      value = op === '*' ? value * atom() : value / atom();
    }
    return value;
  }
  function sum() {
    let value = product();
    while (['+','-'].includes(source[pos])) {
      const op = source[pos++];
      value += op === '+' ? product() : -product();
    }
    return value;
  }
  const result = sum();
  return pos === source.length && Number.isFinite(result) ? Number(result.toPrecision(13)) : null;
}

export const units = {
  长度: { 米: 1, 千米: 1000, 厘米: 0.01, 毫米: 0.001, 英寸: 0.0254, 英尺: 0.3048, 英里: 1609.344 },
  重量: { 千克: 1, 克: .001, 斤: .5, 磅: .45359237, 吨: 1000 },
  温度: { 摄氏度: 1, 华氏度: 1, 开尔文: 1 },
  面积: { 平方米: 1, 平方千米: 1e6, 亩: 2000/3, 公顷: 10000 },
  时间: { 秒: 1, 分钟: 60, 小时: 3600, 天: 86400 },
  容量: { 升: 1, 毫升: .001, 立方米: 1000, 美制加仑: 3.785411784 }
};
export function convert(value, type, from, to) {
  let result = Number(value) * units[type][from] / units[type][to];
  if (type === '温度') {
    if (from === '华氏度') result = (result - 32) * 5 / 9;
    if (from === '开尔文') result -= 273.15;
    if (to === '华氏度') result = result * 9 / 5 + 32;
    if (to === '开尔文') result += 273.15;
  }
  return Number.isFinite(result) && value !== '' ? Number(result.toPrecision(12)) : '—';
}
