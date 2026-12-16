/* ============================================
   KE Tools — Age Calculator
   ============================================ */
KE.registerTool("age", function(container){
  function toDateInputValue(date){
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  function parseDate(value){
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
  }
  const today = toDateInputValue(new Date());

  container.innerHTML = `
    <div class="privacy-badge" style="margin-bottom:16px;">🔒 Processed locally in your browser</div>
    <div class="form-row">
      <div class="form-group"><label>Date of birth</label><input type="date" id="age-dob" max="${today}" /></div>
      <div class="form-group"><label>As of date</label><input type="date" id="age-asof" value="${today}" /></div>
    </div>
    <div class="btn-row"><button class="btn btn-accent" id="age-calc">Calculate age</button></div>
    <div id="age-result"></div>
  `;
  const dob = container.querySelector("#age-dob");
  const asOf = container.querySelector("#age-asof");
  const resultBox = container.querySelector("#age-result");

  container.querySelector("#age-calc").addEventListener("click", () => {
    if(!dob.value){ KE.Utils.toast("Choose a date of birth.", "error"); return; }
    const birth = parseDate(dob.value);
    const ref = parseDate(asOf.value || today);
    if(birth > ref){ KE.Utils.toast("Date of birth can't be after the reference date.", "error"); return; }

    let years = ref.getFullYear() - birth.getFullYear();
    let months = ref.getMonth() - birth.getMonth();
    let days = ref.getDate() - birth.getDate();
    if(days < 0){
      months--;
      const prevMonth = new Date(ref.getFullYear(), ref.getMonth(), 0);
      days += prevMonth.getDate();
    }
    if(months < 0){ months += 12; years--; }
    const birthUtc = Date.UTC(birth.getFullYear(), birth.getMonth(), birth.getDate());
    const refUtc = Date.UTC(ref.getFullYear(), ref.getMonth(), ref.getDate());
    const totalDays = Math.floor((refUtc - birthUtc) / 86400000);

    resultBox.innerHTML = `
      <div class="result-panel">
        <div class="result-big"><div class="num">${years}</div><div class="lbl">Years</div></div>
        <div class="result-row"><span class="rlabel">Years / Months / Days</span><span class="rval">${years}y ${months}m ${days}d</span></div>
        <div class="result-row"><span class="rlabel">Total days lived</span><span class="rval">${totalDays.toLocaleString()}</span></div>
        <div class="result-row"><span class="rlabel">Total weeks lived</span><span class="rval">${Math.floor(totalDays/7).toLocaleString()}</span></div>
      </div>`;
  });
});
