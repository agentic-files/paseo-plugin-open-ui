/** Self-contained demo for /open-ui-demo. No network, no host files. */
export const DEMO_HTML = `<style>
  .demo { display: grid; gap: 16px; }
  .demo h2 { font-size: 18px; font-weight: 500; }
  .demo p { color: var(--color-text-secondary); font-size: 14px; }
  .grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr)); }
  .field { display: grid; gap: 4px; font-size: 13px; color: var(--color-text-secondary); }
  .result { padding: 16px; border-radius: var(--border-radius-lg); background: var(--color-background-secondary); border: 0.5px solid var(--color-border-tertiary); }
  .result strong { display: block; font-size: 28px; font-weight: 500; color: var(--color-text-primary); }
  .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .error { color: var(--color-text-danger); font-size: 13px; min-height: 18px; }
  .status { color: var(--color-text-secondary); font-size: 13px; }
</style>
<div class="demo">
  <div>
    <h2>Split the bill</h2>
    <p>Change any value and the totals update. Sample inputs, not live data.</p>
  </div>
  <div class="grid">
    <label class="field">Bill amount
      <input id="bill" type="number" min="0" max="1000000" step="0.01" value="128.40" />
    </label>
    <label class="field">Tax %
      <input id="tax" type="number" min="0" max="100" step="0.1" value="8.5" />
    </label>
    <label class="field">Tip %
      <input id="tip" type="number" min="0" max="100" step="1" value="18" />
    </label>
    <label class="field">People
      <input id="people" type="number" min="1" max="100" step="1" value="4" />
    </label>
  </div>
  <div class="result">
    <span style="font-size: 13px; color: var(--color-text-secondary);">Total with tax and tip</span>
    <strong id="total">-</strong>
    <span class="status" id="each">-</span>
  </div>
  <p class="error" id="error" role="alert"></p>
  <div class="row">
    <button id="reset" type="button">Reset</button>
    <button id="ask" type="button">Ask about this split</button>
    <span class="status" id="ask-status" role="status"></span>
  </div>
</div>
<script>
  (function () {
    var fields = ["bill", "tax", "tip", "people"].map(function (id) {
      return document.getElementById(id);
    });
    var error = document.getElementById("error");
    var total = document.getElementById("total");
    var each = document.getElementById("each");
    var ask = document.getElementById("ask");
    var askStatus = document.getElementById("ask-status");

    function format(value) {
      return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(value);
    }

    function read() {
      var values = fields.map(function (input) {
        return input.valueAsNumber;
      });
      var bill = values[0];
      var tax = values[1];
      var tip = values[2];
      var people = values[3];
      if (!Number.isFinite(bill) || bill < 0 || bill > 1000000) return "Enter a bill from 0 to 1,000,000.";
      if (!Number.isFinite(tax) || tax < 0 || tax > 100) return "Enter tax from 0 to 100.";
      if (!Number.isFinite(tip) || tip < 0 || tip > 100) return "Enter a tip from 0 to 100.";
      if (!Number.isInteger(people) || people < 1 || people > 100) return "Enter 1 to 100 people.";
      return { bill: bill, tax: tax, tip: tip, people: people };
    }

    function update() {
      var input = read();
      if (typeof input === "string") {
        error.textContent = input;
        total.textContent = "-";
        each.textContent = "-";
        return;
      }
      error.textContent = "";
      var withTax = input.bill * (1 + input.tax / 100);
      var grand = withTax * (1 + input.tip / 100);
      total.textContent = format(grand);
      each.textContent = format(grand / input.people) + " per person, including tax and tip";
    }

    fields.forEach(function (input) {
      input.addEventListener("input", update);
    });

    document.getElementById("reset").addEventListener("click", function () {
      document.getElementById("bill").value = "128.40";
      document.getElementById("tax").value = "8.5";
      document.getElementById("tip").value = "18";
      document.getElementById("people").value = "4";
      askStatus.textContent = "";
      update();
    });

    ask.addEventListener("click", function () {
      var input = read();
      if (typeof input === "string") {
        askStatus.textContent = "Fix the inputs before asking.";
        return;
      }
      ask.disabled = true;
      askStatus.textContent = "Sending question...";
      var text = "Explain this bill split: bill " + input.bill + ", tax " + input.tax + "%, tip " + input.tip + "%, " + input.people + " people.";
      window.openUI.sendPrompt(text).then(function () {
        askStatus.textContent = "Question sent.";
      }).catch(function () {
        askStatus.textContent = "Could not send. Type your question in chat instead.";
      }).finally(function () {
        ask.disabled = false;
      });
    });

    update();
  })();
</script>`;
