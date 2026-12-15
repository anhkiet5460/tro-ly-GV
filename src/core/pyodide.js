// ============================================================================
// LAZY PYODIDE (PYTHON WEBASSEMBLY) ENGINE FOR TEST CASE GENERATION
// ============================================================================

let pyodideInstance = null;
let pyodideLoadingPromise = null;

export function normalizeVnojCode(rawCode) {
  let clean = String(rawCode || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '');

  if (clean.startsWith('thptdd_')) {
    const suffix = clean.slice(7).replace(/^_+|_+$/g, '') || 'bai1';
    return `thptdd_${suffix}`;
  }
  clean = clean.replace(/^_+|_+$/g, '') || 'bai1';
  return `thptdd_${clean}`;
}

export function toThemisCode(vnojCode) {
  const norm = normalizeVnojCode(vnojCode);
  return norm.replace(/^thptdd_/, '').toUpperCase() || 'BAI1';
}

/**
 * Detect Input/Output file format from raw or standardized problem statement.
 * Recognizes patterns like TENBAI.INP / TENBAI.OUT, bai1.in / bai1.out, or stdin/stdout.
 */
export function detectIOFromProblemText(text, fallbackCode = 'thptdd_bai1') {
  const src = String(text || '');
  const inpMatch = src.match(/\b([A-Za-z][A-Za-z0-9_]{0,31})\.(inp|in)\b/i);
  const outMatch = src.match(/\b([A-Za-z][A-Za-z0-9_]{0,31})\.(out|ans)\b/i);

  const fallbackBase = toThemisCode(fallbackCode);
  if (inpMatch || outMatch) {
    const inpBase = (inpMatch?.[1] || outMatch?.[1] || fallbackBase).toUpperCase();
    const outBase = (outMatch?.[1] || inpMatch?.[1] || fallbackBase).toUpperCase();
    const inpExt = (inpMatch?.[2] || 'INP').toUpperCase();
    const outExt = (outMatch?.[2] || 'OUT').toUpperCase();
    const hasMismatch = Boolean(inpMatch && outMatch && inpBase !== outBase);
    return {
      ioMode: 'file',
      folderName: inpBase,
      inputFile: `${inpBase}.${inpExt}`,
      outputFile: `${outBase}.${outExt}`,
      hasMismatch,
      summary: hasMismatch
        ? `Phát hiện tên tệp Input (${inpBase}.${inpExt}) và Output (${outBase}.${outExt}) khác tên gốc — hãy kiểm tra lại!`
        : `Phát hiện nộp bằng tệp: ${inpBase}.${inpExt} / ${outBase}.${outExt} (Thư mục Themis: ${inpBase}).`
    };
  }

  return {
    ioMode: 'stdio',
    folderName: fallbackBase,
    inputFile: `${fallbackBase}.INP`,
    outputFile: `${fallbackBase}.OUT`,
    hasMismatch: false,
    summary: `Không thấy tên tệp .INP/.OUT trong đề → Chuẩn VNOJ (stdin/stdout). Tên gói Themis mặc định: ${fallbackBase}/${fallbackBase}.INP & .OUT.`
  };
}

export function extractSamplesFromVnojMarkdown(mdText) {
  const src = String(mdText || '').replace(/\r\n/g, '\n');
  const samples = [];
  const regex =
    /#{2,3}\s*Sample Input\s*\d*[^\n]*\n+\s*```[^\n]*\n([\s\S]*?)```\s*\n+#{2,3}\s*Sample Output\s*\d*[^\n]*\n+\s*```[^\n]*\n([\s\S]*?)```/gi;
  let m;
  while ((m = regex.exec(src)) !== null) {
    samples.push({
      input: m[1].replace(/^\n+|\n+$/g, ''),
      output: m[2].replace(/^\n+|\n+$/g, '')
    });
  }
  return samples;
}

export function normalizePythonSource(code) {
  return String(code || '')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/^```(?:python|py)?\s*\n?/i, '')
    .replace(/\n?```\s*$/, '')
    .trim();
}

function cleanPyodideError(err) {
  const msg = String(err?.message || err || 'Lỗi Python không xác định');
  const lines = msg.split('\n');
  return lines.slice(-6).join('\n');
}

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Không thể tải ${src}`));
    document.head.appendChild(s);
  });
}

export async function ensurePyodide(onStatus = () => {}) {
  if (pyodideInstance) return pyodideInstance;
  if (pyodideLoadingPromise) return pyodideLoadingPromise;

  pyodideLoadingPromise = (async () => {
    onStatus('Đang tải trình chạy Python WebAssembly (chỉ tải 1 lần ~8MB)...');
    if (typeof window.loadPyodide !== 'function') {
      await loadScriptOnce('https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js');
    }
    pyodideInstance = await window.loadPyodide({
      indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/'
    });

    await pyodideInstance.runPythonAsync(String.raw`
import io, os, re, sys, random, math, string, itertools, collections, bisect, heapq, inspect, time

def _ct_run_solution(sol_code: str, inp_text: str, default_code: str = "BAI1"):
    inp_files = set(re.findall(r'[\x22\x27]([A-Za-z0-9_.-]+\.(?:inp|in))[\x22\x27]', sol_code, flags=re.IGNORECASE))
    out_files = list(dict.fromkeys(re.findall(r'[\x22\x27]([A-Za-z0-9_.-]+\.out)[\x22\x27]', sol_code, flags=re.IGNORECASE)))
    if default_code:
        inp_files.add(f"{default_code}.INP")
        if f"{default_code}.OUT" not in out_files:
            out_files.append(f"{default_code}.OUT")

    for fn in inp_files:
        for variant in {fn, fn.upper(), fn.lower()}:
            with open(variant, "w", encoding="utf-8") as f:
                f.write(inp_text)
    for fn in out_files:
        for variant in {fn, fn.upper(), fn.lower()}:
            if os.path.exists(variant):
                os.remove(variant)

    old_stdin, old_stdout = sys.stdin, sys.stdout
    in_buf = io.StringIO(inp_text)
    out_buf = io.StringIO()
    sys.stdin = in_buf
    sys.stdout = out_buf
    ns = {"__name__": "__main__"}
    t0 = time.perf_counter()
    try:
        exec(compile(sol_code, "<solution.py>", "exec"), ns)
    except SystemExit:
        pass
    finally:
        if sys.stdout is not out_buf and sys.stdout is not old_stdout:
            try:
                sys.stdout.flush()
                sys.stdout.close()
            except Exception:
                pass
        if sys.stdin is not in_buf and sys.stdin is not old_stdin:
            try:
                sys.stdin.close()
            except Exception:
                pass
        sys.stdin, sys.stdout = old_stdin, old_stdout
    elapsed = round((time.perf_counter() - t0) * 1000, 1)

    result_out = out_buf.getvalue()
    if not result_out.strip() and out_files:
        for fn in out_files:
            for variant in (fn, fn.upper(), fn.lower()):
                if os.path.exists(variant):
                    with open(variant, "r", encoding="utf-8") as f:
                        txt = f.read()
                    if txt.strip():
                        result_out = txt
                        break
            if result_out.strip():
                break
    return result_out, elapsed

def _ct_call_generator(gen_ns, ctype, params, local_idx, seed):
    fn = gen_ns["generate_input"]
    rng = random.Random(seed)
    random.seed(seed)
    sig = inspect.signature(fn)
    n_params = len(sig.parameters)
    has_varargs = any(p.kind == inspect.Parameter.VAR_POSITIONAL for p in sig.parameters.values())
    if has_varargs or n_params >= 4:
        res = fn(ctype, params, local_idx, rng)
    elif n_params == 3:
        res = fn(ctype, params, local_idx)
    elif n_params == 2:
        res = fn(ctype, params)
    elif n_params == 1:
        res = fn(ctype)
    else:
        res = fn()
    if isinstance(res, (list, tuple)):
        res = "\n".join(map(str, res))
    else:
        res = str(res)
    if not res.endswith("\n"):
        res += "\n"
    return res
`);
    return pyodideInstance;
  })();

  try {
    return await pyodideLoadingPromise;
  } catch (err) {
    pyodideLoadingPromise = null;
    throw err;
  }
}

export async function generateTestSuiteInBrowser({ problem, testPlan, generatorScript, onStatus = () => {} }) {
  if (!window.JSZip) throw new Error('Thư viện JSZip chưa sẵn sàng.');
  if (!testPlan?.length) throw new Error('Bảng mô tả Test Case đang trống.');
  if (!generatorScript?.trim()) throw new Error('Chưa có script Python sinh Input.');

  const solPy = normalizePythonSource(problem.solutionCodePy || '').trim();
  const cleanGenScript = normalizePythonSource(generatorScript);
  if (!solPy) {
    throw new Error('Bài toán chưa có lời giải Python 3 tham chiếu (hãy mở mục Lời giải tham chiếu ở Bước 1).');
  }

  const py = await ensurePyodide(onStatus);
  const vnojCode = normalizeVnojCode(problem.code || 'thptdd_bai1');
  const themisCode = (problem.ioConfig?.folderName || toThemisCode(vnojCode)).trim().toUpperCase() || 'BAI1';
  const inputFileName = (problem.ioConfig?.inputFile || `${themisCode}.INP`).trim();
  const outputFileName = (problem.ioConfig?.outputFile || `${themisCode}.OUT`).trim();
  const samples = extractSamplesFromVnojMarkdown(problem.content || '');

  onStatus('Đang kiểm tra script sinh dữ liệu đầu vào...');
  py.globals.set('_ct_gen_code', cleanGenScript);
  try {
    await py.runPythonAsync(`
_ct_gen_ns = {
    "random": random, "math": math, "string": string,
    "itertools": itertools, "collections": collections,
    "bisect": bisect, "heapq": heapq
}
exec(compile(_ct_gen_code, "<generator.py>", "exec"), _ct_gen_ns)
if "generate_input" not in _ct_gen_ns:
    raise RuntimeError("Script sinh test thiếu hàm def generate_input(case_type, params, index_in_row, rng)")
`);
  } catch (err) {
    throw new Error(`Lỗi trong Script sinh test:\n${cleanPyodideError(err)}`);
  }

  const cases = [];
  let globalIdx = 0;
  let maxTimeMs = 0;
  const totalExpected = testPlan.reduce((s, r) => s + Math.max(1, Number(r.count) || 1), 0);

  for (let rowIdx = 0; rowIdx < testPlan.length; rowIdx++) {
    const row = testPlan[rowIdx];
    const count = Math.max(1, Math.min(50, Number(row.count) || 1));
    const ctype = String(row.type || 'random').trim();
    const params = String(row.params || row.description || '').trim();
    const group = String(row.group || 'Subtask 1').trim() || 'Subtask 1';
    const points = Number(row.points) || 0;
    const desc = String(row.description || '').trim();

    for (let li = 0; li < count; li++) {
      globalIdx++;
      onStatus(`Đang sinh & chạy Test ${globalIdx}/${totalExpected} (${group})...`);
      await new Promise((r) => setTimeout(r, 0));

      let inputText = '';
      if (ctype.toLowerCase() === 'sample' && li < samples.length) {
        inputText = String(samples[li].input || '').trim() + '\n';
      } else {
        py.globals.set('_ct_arg_type', ctype);
        py.globals.set('_ct_arg_params', params);
        py.globals.set('_ct_arg_li', li);
        py.globals.set('_ct_arg_seed', 202600 + globalIdx * 997 + rowIdx * 31);
        try {
          inputText = String(
            await py.runPythonAsync('_ct_call_generator(_ct_gen_ns, _ct_arg_type, _ct_arg_params, _ct_arg_li, _ct_arg_seed)')
          );
        } catch (err) {
          throw new Error(`Lỗi khi sinh Input Test ${globalIdx} (${group}):\n${cleanPyodideError(err)}`);
        }
      }

      py.globals.set('_ct_sol_code', solPy);
      py.globals.set('_ct_inp_text', inputText);
      py.globals.set('_ct_themis_code', themisCode);
      let outputText = '';
      let ms = 0;
      try {
        const outProxy = await py.runPythonAsync('_ct_run_solution(_ct_sol_code, _ct_inp_text, _ct_themis_code)');
        [outputText, ms] = outProxy.toJs();
        outProxy.destroy();
      } catch (err) {
        throw new Error(`Lỗi khi chạy lời giải Python ở Test ${globalIdx}:\n${cleanPyodideError(err)}`);
      }

      outputText = String(outputText || '');
      if (outputText && !outputText.endsWith('\n')) outputText += '\n';
      maxTimeMs = Math.max(maxTimeMs, ms);

      cases.push({
        index: globalIdx,
        group,
        groupPoints: points,
        type: ctype,
        description: desc,
        inputText,
        outputText,
        timeMs: ms,
        bytes: inputText.length + outputText.length
      });
    }
  }

  const { initYml, themisBlob, vnojBlob } = await rebuildTestZipBlobs({
    vnojCode,
    themisCode,
    inputFileName,
    outputFileName,
    problemContent: problem.content || '',
    cases
  });

  return {
    vnojCode,
    themisCode,
    inputFileName,
    outputFileName,
    cases,
    maxTimeMs,
    initYml,
    themisBlob,
    vnojBlob
  };
}

export async function rebuildTestZipBlobs({
  vnojCode,
  themisCode,
  inputFileName = '',
  outputFileName = '',
  problemContent = '',
  cases = []
}) {
  if (!window.JSZip) throw new Error('Thư viện JSZip chưa sẵn sàng.');
  const inpName = (inputFileName || `${themisCode}.INP`).trim();
  const outName = (outputFileName || `${themisCode}.OUT`).trim();

  // Package Themis ZIP
  const zThemis = new window.JSZip();
  const tRoot = zThemis.folder(themisCode);
  cases.forEach((c) => {
    const folderName = `Test${String(c.index).padStart(2, '0')}`;
    const f = tRoot.folder(folderName);
    f.file(inpName, c.inputText);
    f.file(outName, c.outputText);
  });
  const themisBlob = await zThemis.generateAsync({ type: 'blob' });

  // Package VNOJ ZIP
  const zVnoj = new window.JSZip();
  const groupBuckets = new Map();
  cases.forEach((c) => {
    if (!groupBuckets.has(c.group)) groupBuckets.set(c.group, { points: c.groupPoints, items: [] });
    groupBuckets.get(c.group).items.push(c);
  });
  const initLines = [`archive: ${vnojCode}.zip`, 'test_cases:'];
  cases.forEach((c) => {
    const pad = String(c.index).padStart(2, '0');
    zVnoj.file(`${pad}.in`, c.inputText);
    zVnoj.file(`${pad}.out`, c.outputText);
  });
  for (const [, grpData] of groupBuckets.entries()) {
    const pts = grpData.points || Math.round(100 / Math.max(1, groupBuckets.size));
    initLines.push(`  - points: ${pts}`);
    initLines.push(`    batched:`);
    grpData.items.forEach((c) => {
      const pad = String(c.index).padStart(2, '0');
      initLines.push(`      - {in: ${pad}.in, out: ${pad}.out}`);
    });
  }
  const initYml = initLines.join('\n') + '\n';
  zVnoj.file('init.yml', initYml);
  zVnoj.file('statement.md', problemContent);
  const vnojBlob = await zVnoj.generateAsync({ type: 'blob' });

  return { initYml, themisBlob, vnojBlob };
}

function normalizeJudgeOutput(str) {
  return String(str || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd())
    .join('\n')
    .trim();
}

export async function verifySolutionAgainstCases({ solutionCodePy, themisCode = 'BAI1', cases = [], onStatus = () => {} }) {
  const cleanCode = normalizePythonSource(solutionCodePy || '').trim();
  if (!cleanCode) throw new Error('Chưa có mã nguồn Python 3 để kiểm tra.');
  if (!cases.length) throw new Error('Chưa có bộ test case nào để kiểm tra.');

  const py = await ensurePyodide(onStatus);
  const results = [];
  let passedCount = 0;
  let maxTimeMs = 0;

  for (let i = 0; i < cases.length; i++) {
    const c = cases[i];
    onStatus(`Đang chấm thử Test #${c.index}/${cases.length}...`);
    await new Promise((r) => setTimeout(r, 0));

    py.globals.set('_ct_sol_code', cleanCode);
    py.globals.set('_ct_inp_text', c.inputText);
    py.globals.set('_ct_themis_code', themisCode);

    try {
      const outProxy = await py.runPythonAsync('_ct_run_solution(_ct_sol_code, _ct_inp_text, _ct_themis_code)');
      const [actualRaw, ms] = outProxy.toJs();
      outProxy.destroy();

      const actualOutput = String(actualRaw || '');
      const normActual = normalizeJudgeOutput(actualOutput);
      const normExpected = normalizeJudgeOutput(c.outputText);
      const isAC = normActual === normExpected;
      if (isAC) passedCount++;
      maxTimeMs = Math.max(maxTimeMs, ms);

      results.push({
        index: c.index,
        verdict: isAC ? 'AC' : 'WA',
        actualOutput: actualOutput && !actualOutput.endsWith('\n') ? `${actualOutput}\n` : actualOutput,
        expectedOutput: c.outputText,
        errorMsg: '',
        timeMs: ms
      });
    } catch (err) {
      results.push({
        index: c.index,
        verdict: 'RTE',
        actualOutput: '',
        expectedOutput: c.outputText,
        errorMsg: cleanPyodideError(err),
        timeMs: 0
      });
    }
  }

  return {
    passedCount,
    totalCount: cases.length,
    maxTimeMs,
    results
  };
}

export async function validateCasesInBrowser({ validatorScript, cases = [], onStatus = () => {} }) {
  const cleanVal = normalizePythonSource(validatorScript || '').trim();
  if (!cleanVal) throw new Error('Chưa có script Python Validator (validate_input).');
  if (!cases.length) throw new Error('Chưa có bộ test case nào để kiểm tra ràng buộc.');

  const py = await ensurePyodide(onStatus);
  py.globals.set('_ct_val_code', cleanVal);
  try {
    await py.runPythonAsync(`
_ct_val_ns = {"math": math, "re": re, "collections": collections}
exec(compile(_ct_val_code, "<validator.py>", "exec"), _ct_val_ns)
if "validate_input" not in _ct_val_ns:
    raise RuntimeError("Script Validator thiếu hàm def validate_input(inp_text: str) -> tuple[bool, str]")
`);
  } catch (err) {
    throw new Error(`Lỗi cú pháp trong Validator:\n${cleanPyodideError(err)}`);
  }

  const results = [];
  let validCount = 0;
  for (let i = 0; i < cases.length; i++) {
    const c = cases[i];
    onStatus(`Đang kiểm tra ràng buộc Input Test #${c.index}/${cases.length}...`);
    await new Promise((r) => setTimeout(r, 0));
    py.globals.set('_ct_val_inp', c.inputText);
    try {
      const outProxy = await py.runPythonAsync(`
_r = _ct_val_ns["validate_input"](_ct_val_inp)
if isinstance(_r, tuple) and len(_r) >= 2:
    _ok, _msg = bool(_r[0]), str(_r[1])
else:
    _ok, _msg = bool(_r), ("Hợp lệ" if _r else "Không đạt ràng buộc")
(_ok, _msg)
`);
      const [ok, msg] = outProxy.toJs();
      outProxy.destroy();
      if (ok) validCount++;
      results.push({ index: c.index, valid: Boolean(ok), message: String(msg || '') });
    } catch (err) {
      results.push({ index: c.index, valid: false, message: cleanPyodideError(err) });
    }
  }
  return { validCount, totalCount: cases.length, results };
}
