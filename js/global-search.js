const createElement = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

export const initializeGlobalSearch = (appData) => {
  const searchInput = document.getElementById("global-search-input");
  const resultPanel = createElement("div", "global-search-results");
  resultPanel.hidden = true;
  searchInput.parentElement.append(resultPanel);

  const renderResults = () => {
    const query = searchInput.value.trim().toLowerCase();
    resultPanel.replaceChildren();
    if (query.length < 2) {
      resultPanel.hidden = true;
      return;
    }

    const results = [
      ...appData.jobs.filter((job) => [job.id, job.title, job.category].some((value) => String(value || "").toLowerCase().includes(query))).map((job) => ({ type: "Job", title: job.title, detail: `${job.id} · ${job.status}`, target: "#jobs", input: "job-search" })),
      ...appData.customers.filter((person) => [person.name, person.email, person.phone].some((value) => String(value || "").toLowerCase().includes(query))).map((person) => ({ type: "Customer", title: person.name, detail: person.email || person.phone || person.id, target: "#customers", input: "customer-search" })),
      ...appData.technicians.filter((person) => [person.name, person.specialty, person.email, person.phone].some((value) => String(value || "").toLowerCase().includes(query))).map((person) => ({ type: "Technician", title: person.name, detail: person.specialty || person.id, target: "#technicians", input: "technician-search" }))
    ].slice(0, 8);

    if (!results.length) {
      resultPanel.append(createElement("p", "global-search-empty", "No matching jobs, customers or technicians."));
    } else {
      results.forEach((result) => {
        const button = createElement("button", "global-search-result");
        button.type = "button";
        const copy = createElement("span", "global-search-result-copy");
        copy.append(createElement("strong", "", result.title), createElement("small", "", result.detail));
        button.append(createElement("span", "global-search-result-type", result.type), copy);
        button.addEventListener("click", () => {
          window.location.hash = result.target;
          const targetInput = document.getElementById(result.input);
          targetInput.value = result.type === "Job" ? result.title : result.title;
          targetInput.dispatchEvent(new Event("input", { bubbles: true }));
          searchInput.value = "";
          resultPanel.hidden = true;
        });
        resultPanel.append(button);
      });
    }
    resultPanel.hidden = false;
  };

  searchInput.addEventListener("input", renderResults);
  searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      searchInput.value = "";
      resultPanel.hidden = true;
      searchInput.blur();
    }
  });
  document.addEventListener("pointerdown", (event) => {
    if (!searchInput.parentElement.contains(event.target)) resultPanel.hidden = true;
  });
};
