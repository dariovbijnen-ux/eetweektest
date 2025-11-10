const form = document.getElementById("preferences-form");
const menuContainer = document.getElementById("menu-container");
const menuSection = document.querySelector(".menu");

let currentMenu = [];

// Fetch recepten via backend
async function generateMenu(favorite, diet) {
  try {
    const response = await fetch(`/api/recipes?query=${favorite}&diet=${diet}`);
    const data = await response.json();
    if (!data || data.length === 0) {
      alert("Geen recepten gevonden!");
      return [];
    }
    return data;
  } catch (error) {
    console.error("Fout bij ophalen recepten:", error);
    alert("Er is iets misgegaan met de recepten API.");
    return [];
  }
}

// Formulier submit
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const favorite = document.getElementById("favorite").value.trim();
  const diet = document.getElementById("diet").value;

  if (!favorite) {
    alert("Vul minimaal één voorkeur in (bijv. kip, pasta, vegetarisch).");
    return;
  }

  currentMenu = await generateMenu(favorite, diet);
  renderMenu();

  menuSection.scrollIntoView({ behavior: "smooth" });
});

// Render menu
function renderMenu() {
  menuContainer.innerHTML = "";
  const days = ["Maandag","Dinsdag","Woensdag","Donderdag","Vrijdag","Zaterdag","Zondag"];

  currentMenu.forEach((recipe, index) => {
    const card = document.createElement("div");
    card.classList.add("day-card");
    card.dataset.index = index;

    if (recipe) card.setAttribute("draggable", true);

    if (!recipe) {
      card.classList.add("placeholder");
      card.innerHTML = `
        <div class="plus-container">
          <div class="plus">+</div>
          <div class="plus-text">Voeg gerecht toe</div>
        </div>
      `;
    } else {
      card.innerHTML = `
        <button class="remove-btn">&times;</button>
        <h3>${days[index]}</h3>
        <img src="${recipe.image}" alt="${recipe.name}">
        <p>${recipe.name}</p>
      `;
    }

    // Drag events
    card.addEventListener("dragstart", (e) => {
      e.dataTransfer.setData("text/plain", index);
      card.classList.add("dragging");
    });
    card.addEventListener("dragend", () => card.classList.remove("dragging"));
    card.addEventListener("dragover", (e) => { e.preventDefault(); card.classList.add("drag-over"); });
    card.addEventListener("dragleave", () => card.classList.remove("drag-over"));
    card.addEventListener("drop", (e) => {
      e.preventDefault();
      card.classList.remove("drag-over");
      const fromIndex = parseInt(e.dataTransfer.getData("text/plain"));
      const toIndex = index;
      [currentMenu[fromIndex], currentMenu[toIndex]] = [currentMenu[toIndex], currentMenu[fromIndex]];
      renderMenu();
    });

    menuContainer.appendChild(card);
  });
}

// Klik op kaarten
menuContainer.addEventListener("click", async (e) => {
  const card = e.target.closest(".day-card");
  if (!card) return;

  const index = parseInt(card.dataset.index);

  if (e.target.classList.contains("remove-btn")) {
    currentMenu[index] = null;
    renderMenu();
    return;
  }

  if (e.target.closest(".plus-container")) {
    const favorite = document.getElementById("favorite").value.trim();
    const diet = document.getElementById("diet").value;
    const newRecipes = await generateMenu(favorite, diet);
    if (newRecipes.length > 0) {
      currentMenu[index] = newRecipes[Math.floor(Math.random() * newRecipes.length)];
      renderMenu();
    }
    return;
  }

  if (currentMenu[index]) {
    const days = ["Maandag","Dinsdag","Woensdag","Donderdag","Vrijdag","Zaterdag","Zondag"];
    showRecipeDetails(days[index], currentMenu[index]);
  }
});

// Popup voor gerecht met aantal personen
function showRecipeDetails(day, recipe) {
  const overlay = document.createElement("div");
  overlay.classList.add("overlay");

  // Gebruik opgeslagen aantal personen, anders 1
  let persons = recipe.persons || 1;

  const getIngredientsHTML = () => {
    return recipe.ingredients.map(i => {
      const amountMatch = i.amount.match(/^([\d.,]+)\s*(.*)$/);
      let qty = i.amount;
      if (amountMatch) {
        qty = parseFloat(amountMatch[1].replace(",", ".")) * persons + " " + (amountMatch[2] || "");
      }
      return `<li>${i.item} – ${qty}</li>`;
    }).join("");
  };

  const getMacrosHTML = () => {
    if (!recipe.macros) return "";
    const protein = recipe.macros.protein * persons;
    const carbs = recipe.macros.carbs * persons;
    const fat = recipe.macros.fat * persons;
    return `
      <span class="protein">Eiwitten: ${protein} g</span>
      <span class="carbs">Koolhydraten: ${carbs} g</span>
      <span class="fat">Vetten: ${fat} g</span>
    `;
  };

  const recipeInfoHTML = `
    <div class="recipe-info" style="display:flex; justify-content:space-between; align-items:center;">
      <span class="duration">⏱ ${recipe.duration} min</span>
      <span class="macros">${getMacrosHTML()}</span>
    </div>
  `;

  overlay.innerHTML = `
    <div class="popup">
      <h2>${day} – ${recipe.name}</h2>
      <img src="${recipe.image}" alt="${recipe.name}">
      ${recipeInfoHTML}
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
        <label for="persons">Aantal personen:</label>
        <input type="number" id="persons" min="1" value="${persons}" style="width:60px;">
      </div>
      <h4>Ingrediënten:</h4>
      <ul class="ingredients-list">
        ${getIngredientsHTML()}
      </ul>
      <h4>Bereidingswijze:</h4>
      <p>${recipe.instructions}</p>
      <button id="close-popup">Sluiten</button>
    </div>
  `;

  document.body.appendChild(overlay);

  // Update ingredients, macro's en onthoud personen in recipe object
  overlay.querySelector("#persons").addEventListener("input", (e) => {
    persons = parseInt(e.target.value) || 1;
    overlay.querySelector(".ingredients-list").innerHTML = getIngredientsHTML();
    overlay.querySelector(".macros").innerHTML = getMacrosHTML();
    recipe.persons = persons; // opslaan zodat popup onthoudt
  });

  overlay.querySelector("#close-popup").addEventListener("click", () => overlay.remove());
  overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });
}

// ===================== Boodschappenlijst met optellen en checkboxes =====================
const shoppingListBtn = document.getElementById("shopping-list-btn");

if (shoppingListBtn) {
  shoppingListBtn.addEventListener("click", () => {
    const ingredientsMap = new Map();

    currentMenu.forEach(recipe => {
      if (recipe && recipe.ingredients) {
        const persons = recipe.persons || 1; // gebruik opgeslagen aantal personen
        recipe.ingredients.forEach(({ item, amount }) => {
          const match = amount.match(/^([\d.,]+)\s*(.*)$/);
          let quantity = null;
          let unit = "";
          if (match) {
            quantity = parseFloat(match[1].replace(",", ".")) * persons;
            unit = match[2] || "";
          } else {
            unit = amount;
          }

          if (!ingredientsMap.has(item)) ingredientsMap.set(item, []);
          ingredientsMap.get(item).push({ quantity, unit });
        });
      }
    });

    if (ingredientsMap.size === 0) {
      alert("Er staan nog geen gerechten in je weekmenu!");
      return;
    }

    // Bereken totalen en maak list items met checkbox
    const listItems = [];
    ingredientsMap.forEach((entries, item) => {
      const totals = {};
      entries.forEach(({ quantity, unit }) => {
        if (quantity != null) {
          if (!totals[unit]) totals[unit] = 0;
          totals[unit] += quantity;
        } else {
          totals[unit] = null;
        }
      });

      const totalStr = Object.entries(totals).map(([unit, total]) => total != null ? `${total} ${unit}`.trim() : unit).join(" + ");

      listItems.push(`
        <li class="shopping-item" style="display:flex; align-items:center; margin:0.3rem 0;">
          <input type="checkbox" class="ingredient-checkbox" style="margin-right:10px; flex:0 0 20px;">
          <span class="ingredient-name" style="flex:1;">${item}</span>
          <span class="ingredient-amount" style="flex:1; text-align:right;">${totalStr}</span>
        </li>
      `);
    });

    // Popup maken met kolomkopjes
    const overlay = document.createElement("div");
    overlay.classList.add("overlay");
    overlay.innerHTML = `
      <div class="popup">
        <h2>🛒 Jouw boodschappenlijst</h2>
        <ul>
          <li style="display:flex; justify-content:space-between; font-weight:bold; margin-bottom:0.5rem;">
            <span style="flex:0 0 20px;">Verwijder Product</span>
            <span style="flex:1; text-align:right;">Hoeveelheid</span>
          </li>
          ${listItems.join("")}
        </ul>
        <button id="close-list">Sluiten</button>
      </div>
    `;
    document.body.appendChild(overlay);

    // Checkbox functionaliteit: doorstrepen bij aanvinken
    overlay.querySelectorAll(".ingredient-checkbox").forEach(checkbox => {
      checkbox.addEventListener("change", (e) => {
        const itemSpan = e.target.nextElementSibling;
        if (e.target.checked) {
          itemSpan.classList.add("checked");
        } else {
          itemSpan.classList.remove("checked");
        }
      });
    });

    overlay.querySelector("#close-list").addEventListener("click", () => overlay.remove());
    overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });
  });

  // ===================== Hamburger menu =====================
const hamburger = document.querySelector(".hamburger");
const navRight = document.querySelector(".nav-right");

if (hamburger && navRight) {
  hamburger.addEventListener("click", () => {
    hamburger.classList.toggle("active");
    navRight.classList.toggle("active");
  });
}

}
