# NutriApp: Web-Based Protein Optimisation for Budget-Constrained Food Choice

**Technical Project Report**  
*NutriApp — Design, Implementation, and Evaluation*

> **Typesetting note (for Google Docs / A4):** After pasting, set **12 pt** body (Times New Roman or your institute’s font), **1.5** line spacing, **2 cm** margins, and **Heading 1/2/3** styles for chapter and section titles. Mermaid code blocks in this file are **diagrams**—export to PNG from [mermaid.live](https://mermaid.live) and insert with a **figure caption** below.  
> **Approximate length:** The narrative below (excluding long fenced code) is **expanded** to land near **7–8 printed pages** in Google Docs with the settings above, once headings are styled, figures inserted, and code fences shortened or removed if your guide limits appendix-style listings.

**Algorithm at a glance (this project).** The optimisation **engine** in NutriApp is **best-first branch-and-bound (B&B)** applied to the **0/1 knapsack** problem: *maximise total protein (grams) subject to total price in Indian rupees not exceeding a user-entered budget*, with **each** menu line either **taken** or **not**—never a fractional serving in the current model. This chapter’s Section 2.0 develops the method and **argues** why it is a **suitable** fit for a **teaching-oriented**, **optimal** (within the 0/1 model) **web** **tool** compared with **greedy** rules, **brute** force, **dynamic** **programming**, or **heuristic/ML** **shortcuts**.

**Abstract** — NutriApp is a **browser-based** decision-support system for **protein-optimised** meal or menu planning under a **strict money budget** expressed in **Indian rupees (₹)**. The end user types a **line-based** text menu (one item per line): for each line, a **dish name**, a **list price in rupees**, and an **approximate protein mass in grams**, separated by commas; the name field may itself contain commas because the implementation parses each line with a **right-split** on the last two comma-separated values. The server transposes that input into a classical **0/1 knapsack** problem in which knapsack **capacity** is the budget, **item weights** are prices, and **item values** are protein masses. The optimisation engine is a **best-first branch-and-bound** (B&B) search that maintains a **priority queue** of **live** search nodes ordered by a **valid upper bound** on achievable protein from that partial choice. The implementation records **wall-clock** runtime, the **optimal** total protein and the corresponding **set of chosen dishes**, and it builds a **Graphviz** `Digraph` in **DOT** form so the browser, via **d3-graphviz** and a WebAssembly build of Graphviz, can render a **state-space (search) tree** for pedagogy and transparency. The web tier is the **Flask** microframework with **Jinja2**-rendered **HTML5** and **Bootstrap**-based styling, Indian English and **₹-centric** copy, and a small amount of custom **JavaScript** for the graph. This document, aimed at a technical audience, explains the **operational** domain, the **formal** problem, **social and environmental** positioning against the **Sustainable Development Goals (SDGs)**, a detailed **methodology and system design** with diagrams, the **concrete** software stack and **test** strategy, and a **conclusion** with **limitations** and **extensions**. The work demonstrates that a **lean**, **open**, **verifiable** optimisation pipeline can be attached to a familiar food-ordering idiom (price in rupees, protein as printed on a label or estimated at home) without resorting to black-box heuristics or cloud-only **large language models** for the core computation.

---

## Table of Contents

1. [Chapter 1: Introduction and Context](#chapter-1-introduction-and-context)  
2. [Chapter 2: System Design & Methodology](#chapter-2-system-design--methodology) (includes **Section 2.0 — Algorithm used, formulation, and suitability**)  
3. [Chapter 3: Implementation & Testing](#chapter-3-implementation--testing)  
4. [Chapter 4: Conclusion & Future Scope](#chapter-4-conclusion--future-scope)  
5. [References](#references)  
6. [Appendix](#appendix)

---

# Chapter 1: Introduction and Context

## 1.1 Background

**1.1.1 The operational domain**  
In India, daily food choice is **economically** constrained: hostels, company canteens, street **dhaba** menus, **messes**, food-delivery **aggregators** (Zomato, Swiggy, *etc.*), and home cooking all offer **competing** options that differ in both **sticker price in rupees** and **macronutrient** profile. **Dietary protein** is a widely understood marker of *satiety* and of **lean mass** support in active populations, yet the **optimal** way to *maximise* protein for a *fixed* spend is not obvious when there are more than a handful of candidate dishes. A human, without systematic enumeration, can miss a combination that is **affordable** as a *set* (total price at or below a budget) but that yields **higher** total protein than a naïve “pick the highest protein-per-100 g item” or “pick the cheapest” rule. **Combinatorial** explosion appears as soon as the menu has ten or more lines; mental arithmetic becomes unreliable, and a spreadsheet, unless explicitly modelling **binary** inclusion, may suggest **fractional** portions that a real tiffin or single plate may not support at the *same* unit price. NutriApp is scoped to the **0/1** (take it or leave it) interpretation: **one** unit of a listed line item at the listed price, which matches many **a la carte** canteen rows and *single* combo portions.

**1.1.2 How similar problems are handled today**  
- **Intuition and habit:** Fast but can **underestimate** possible protein (user never tries a particular pair of items together).  
- **Greedy heuristics:** For example, sort by *protein per rupee* and take items in order until the budget is exhausted. That strategy is **not** generally optimal for the 0/1 knapsack (a slightly less efficient protein-per-rupee item might *unlock* a better **pairing** with another high-protein, medium-price dish).  
- **Spreadsheets** with the Excel **Solver** or similar: can implement integer programming if the user sets it up, but the **friction** is high, and the model is not **portable** as a one-click public web form.  
- **Consumer diet apps** (calorie banks, *step counters* with meal logging): good for **awareness** and **tracking** but rarely expose an **exhaustive, optimal subset** of a *user-typed* menu in rupees.  

**1.1.3 Role of this system**  
NutriApp is a **special-purpose** layer: the user brings their **own** data (as they would retype a canteen board or a delivery-app cart in rupees and **their** label or home estimate of protein in grams). The system **formalises** the choice as a **0/1 knapsack** and uses **discrete-optimisation** methods that, for this model class, are **sound** and **complete** for optimality, subject to the correctness of the **numeric** inputs. The **user interface** (Indian English, **₹**-first) and the **educational** search-tree view differentiate it from a headless knapsack library call.

**1.1.4 End-to-end data flow in one paragraph**  
A **client–server** **Flask** application serves **static** assets and **HTML** over **HTTP**. The **/app** route accepts **POST** with **HTML form** fields `limit` (budget) and `detail` (block of lines). The server **module** `branch_and_bound` **tokenises** each non-empty line, **sorts** items by **protein per rupee** to strengthen **upper bounds** in the B&B, **runs** the search, and returns: **(i)** a floating-point **optimal** total protein, **(ii)** a list of **strings** (chosen dish *names* as typed), **(iii)** a `graphviz.Digraph` (exported as a string in the page for the **DOT**-based **SVG** in the client), and **(iv)** **elapsed** seconds. The result page re-renders the form and **conditionally** injects a **Results** and **State space tree** block.

---

## 1.2 Problem Statement

**1.2.1 Formal problem (0/1 knapsack)**  
Given a **strictly positive** budget **W** (interpreted in this project as **rupees**), and **n** **distinct** line items *i = 1,…,n*, each with a **weight** w_i (here: **price in ₹**) and a **value** p_i (here: **protein in grams**), find a binary **decision** vector (x_1,…,x_n) ∈ {0,1}^n that **maximises** the **objective** ∑_{i=1..n} p_i x_i **subject to** the **knapsack constraint** ∑_{i=1..n} w_i x_i ≤ W. This is the **0/1 knapsack** problem, **NP-hard** in the *weak* sense: exact algorithms in the worst case can be **exponential** in n, but in practice the **integer** **branch-and-bound** method with a **tight** bound and **pruning** often explores only a **small** fraction of the 2^n assignments for moderate n and for **data** with **sensible** price–protein ratios. The project **assumes** w_i, p_i > 0; **zero** price would cause **division** issues in the **protein-per-rupee** sort and in bound computation and is **rejected** at runtime with a **clear** error in the form layer where applicable.

**1.2.2 Mapping from “food” to “mathematics”**  
Each **dish** is one **row** in the user’s textarea. The **dish name** is **categorical** (label only) and has **no** effect on the **optimisation** other than to **display** the **chosen** set at the end. The **rupee** price is the only **scarce resource**; **protein** is the only **objective** **coefficient** in the scope of this work. The mapping is **deliberately** minimal: **no** **calories**, **fats**, or **fibre** are modelled, so the **optimum** is **only** “best for **protein** under **₹**” and **not** a **clinical** diet plan.

**1.2.3 Why the problem is hard for humans at scale**  
The **brute** approach **enumerates** all 2^n subsets, adds prices, keeps the best **feasible** total protein, and is **viable** only for n ≤ ~25 on a laptop in a naïve loop in Python, and is **poor** pedagogy. The **B&B** approach in NutriApp **stops** exploring **entire** subtrees when the **bound** on that **node** cannot **beat** the best **protein** **already** found, which is how **exponential** *time* in the worst case can still be **practical** for **canteen-sized** n on a **single** user **POST**.

**1.2.4 Problem significance and the gap in existing tools**  
**Significance:** **Adequate** protein, within **what a household** can pay, is **relevant** to **muscle** maintenance, **child** growth, and **recovery** from illness—always **in conjunction** with a **diverse** diet and a **clinician** when needed. **Economic** **stress** in **urban** and **rural** India often forces **trade-offs** at the **Thali** or **plate** level; a **transparent** “**what is the** **best I can do in protein for this** **₹**?” result can **nudge** **awareness** without **replacing** a **dietitian**. **Gap:** tools that **log** what you ate are **abundant**; tools that, from **your** **typed** menu, **return** a **proven** **0/1** **optimum** in **rupees** with an **educational** **search** **tree** are **not** a **default** feature of **consumer** apps, hence **this** system.

---

## 1.3 Social & Environmental Relevance

**1.3.1 Social context (India and beyond)**  
Many **public** and **private** **institutional** canteens publish a **static** **price** list. **Hostel** **students** and **daily** **wage** **workers** often have a **fixed** **pocket** **money** per **day** or per **meal**. The **cognitive** **load** of “**is** this **the** best **I** can do **for** protein **today**?” is **unfair** to push entirely onto the **diner** without a **decision** **aid**. NutriApp, when **fed** **realistic** **prices** and **label**-consistent **protein** values, can **suggest** a **concrete** **subset** of **line** **items** that is **optimal** **under** a **simplified** **model**. The **societal** **value** is **educative** and **enabling** rather than **normative** about **taste** or **culture**—the **dish** **names** are **arbitrary** **strings**; the user **stays** in **control** of **which** **menu** to **enter**.

**1.3.2 Environmental and resource angles**  
The **code** path is **lean**: **one** **HTTP** **round-trip**, **O(n)** **parse** and **sort** **plus** the **B&B** **search**; **no** **GPU** **cluster**, **no** **GPU**-hours for **inference**, **no** **persistent** **user** **database** in the **default** design. The **indirect** **ecological** **link** is **optional** and **theoretical:** **if** a **user** **orders** **less** **excess** **food** after **comparing** **protein** **per** **rupee** **rationally**, **wasted** **calories** and **packaging** from **rejected** or **leftover** **plates** **might** **fall**—**not** **measured** in this project. The **infrastructure** **footprint** of **serving** **Flask** on a **VPS** or **PaaS** is **conventional** and **comparable** to any **stateless** **web** app.

| Role | SDG | Rationale (NutriApp) |
|------|-----|------------------------|
| **Primary** | **2 — Zero Hunger** | **Nutrient** **density** (protein) per **spend** is **tied** to **food** **security** in **outcomes**; the tool **surfaces** **“best** **protein** **per** **₹**” **subset** under **a** **hard** **cap**. |
| **Primary** | **3 — Good Health and Well-being** | **Protein** is **one** **pillar** of **diet** **quality**; **transparency** of **a** **mathematical** **optimum** **supports** **informed** **self-management** of **canteen**-style **choices** (not **clinical** **prescription**). |
| **Secondary** | **12 — Responsible Consumption and Production** | **Budget-locked** **selection** can **align** with **intentional** **ordering** and **potentially** **less** **over-ordering**; **outcomes** **vary** by **user** **behaviour**. |
| **Secondary** | **4 — Quality Education** | **B&B** and **0/1** knapsack are **staple** **undergraduate** **algorithms**; the **on-screen** **tree** **makes** **abstract** **state** **space** **visible**. |
| **Secondary** | **9 — Industry, Innovation and Infrastructure** | Reproducible **open-stack** (Python, Flask) **pattern** for **extending** into **canteen** or **POS**-linked **workflows** if **APIs** are added later. |

---

## 1.4 Scope

**1.4.1 Functional scope (in)**  
- **Web** **shell:** **Jinja2** **templates** for **/** (marketing / explanation), **/about** (project description in **Indian** **English**), **/app** (form + result).  
- **Data** **entry:** `limit` **∈** **ℝ** (as **string** from **form**, **coerced** to **float** for **W**), `detail` **as** **multiline** **text**; **parsing** **strips** **empty** **lines** and **validates** **three** **fields** per **line** after **rstrip**-then-**rsplit**(',', **2**).  
- **Computation:** **one** **optimisation** **per** **POST**; **no** **session**-stored **menu**; **no** **user** **accounts**.  
- **Outputs:** **scalar** max **protein**, **list** of **dish** **name** **strings** (in **the** **order** of **inclusion** in the **B&B** **path**, **reconciled** to **names** in **the** **sorted** **item** **array**), **time** in **seconds**, and **string** form of a **graphviz** **Digraph** **embedded** in **HTML** for **the** **client** **graph** **painter**.  
- **Quality** **assurance** **in** **repo** **scope:** **unit** and **light** **integration** **tests** in **pytest**.

**1.4.2 Explicit exclusions (out)**  
- **Not** a **FSSAI**-certified **nutrition** **database**; **not** a **diabetes** or **allergy** **filter**.  
- **Not** a **multi-day** **meal** **planner**; **each** **POST** is **independent** (no “**breakfast** **already** **spent** **₹****80**” **across** **calls**).  
- **Not** a **stochastic** model (**no** **variance** in **portions**).  
- **Not** **unbounded** knapsack (you **cannot** **order** the **same** **line** **twice** at the **same** **unit** **price** in **this** **code** **path**; **replicate** a **row** in **the** **textarea** **manually** if the **canteen** **allows** **two** **plates**).  
- **Browser** **graph** may **fail** on **very** old **browsers** or **blocked** **WASM**; **optimality** of **numbers** is **independent** of **drawing** **success**.

**1.4.3 Boundaries and assumptions**  
- **Input** **validation** is **syntactic** (three **well-formed** **numeric** **tails**); **not** **semantic** (**no** “**mutton** is **not** **veg**” **engine**).  
- **All** **prices** **and** **proteins** are **treated** as **exact** **reals** in **the** **solver**; **round-off** in **jQuery**-free **form** is **at** the **HTML** **input** / **user** **typing** **level**.  
- **Deployment** (Dockerfile **present** in **repo** for **portability**; **Vercel**-style **JSON** in **vercel** for **PaaS** **examples**) is **out** of the **academic** **core** and **cited** only as **infrastructure** **option**.

---

# Chapter 2: System Design & Methodology

## 2.0 The algorithm used, its formulation, and why it is suitable

This section answers—explicitly, in one place—**which** algorithm powers NutriApp, **how** the food-selection problem is reduced to a standard discrete-optimisation form, and **why** that choice is appropriate for a budget–protein web application aimed at an Indian-English, rupee-denominated user experience.

### 2.0.1 Name and classification

**Algorithm name:** *Best-first branch-and-bound search* (also written **best-bound-first** in some texts) for the *binary knapsack* with **0/1** decision variables. In the code repository the implementation lives in `modules/branch_and_bound.py` and is invoked on every successful form submission to `/app`.

**Problem class (combinatorial):** *0/1 knapsack* (sometimes “binary knapsack” or “0–1 knapsack”). *Capacity* of the knapsack = user’s **budget in ₹**; *weight* of each item = **price in ₹** for one listed serving; *value* of each item = **protein in grams** for that serving. *Decision* for each line *i* is a **binary** variable *x*ᵢ ∈ {0,1} meaning *do not order* (0) or *order one unit* (1) of that line at the stated price. The objective is **linear**; the feasible set is the intersection of the **single** *budget* *inequality* with **{0,1}ⁿ*.

**Theoretical status:** 0/1 knapsack is *NP-hard* in the weak sense; no known polynomial-time algorithm solves *all* instances optimally unless **P = NP**. That does **not** make the real-time web use-case hopeless: **(i)** canteen menus in practice have modest *n*; **(ii)** branch-and-bound with **informed** *bounds* and **pruning* often needs only a *small* fraction of the 2*ⁿ* subsets; **(iii)* NutriApp is not trained on a billion-weight benchmark—its target is *interactive* use with *human-sized* *detail* *strings*.

### 2.0.2 From “dish, ₹, g protein” to 0/1 knapsack (reduction, step by step)

**Step 1 — Normalise user text.** The browser sends the textarea as one string, possibly with Unix (`\n`) or Windows line endings. Empty lines are dropped. Each *non-empty* line is split by taking the *last* two comma-separated fields as *price* and *protein* (and everything before the *second-from-last* comma as the *dish* *name*), so a name like *“butter, naan (2)”* remains legal.

**Step 2 — Build arrays.** The implementation builds parallel arrays: *n* *items*, for each: *w*ᵢ = price, *p*ᵢ = protein, plus the string name. **All** *w*ᵢ, *p*ᵢ are converted to *float* for arithmetic.

**Step 3 — Re-order (pre-processing for stronger bounds).** Items are *sorted* in **decreasing** order of *p*ᵢ *⁄* *w*ᵢ (protein per rupee, “**bang** *for* the **buck*” in nutrition terms). This sort does **not** *replace* the need for 0/1 search—**greedy** *take-in-order* on this sort is *not* generally optimal for 0/1 knapsack—but the order **tightens** the **upper** **bound** *used* *inside* `get_bound`, which in turn *accelerates* **fathoming** in branch-and-bound.

**Step 4 — Knapsack instance.** *Capacity* *W* = *limit* from the form. *Optimise* ∑ *p*ᵢ *x*ᵢ *subject* *to* ∑ *w*ᵢ *x*ᵢ ≤ *W* and *x*ᵢ ∈ {0,1}. That is **exactly** the problem NutriApp solves at the *math* *layer*.

This reduction is *standard* in operations-research and algorithms courses; the **only* “*domain*” *novelty*” here is *interpretation*: **value** = *public*-*health*-*adjacent* *nutrient* (protein) rather than *revenue* or *importance* *scores* in a *scheduling* *problem*.

### 2.0.3 What “branch-and-bound” does (without loading every subset)

*Branch* refers to a **search** *tree* of **partial** *decisions*—at *depth* *k* you have decided, for the first *k* *items* *in* *the* *sorted* *list*, *whether* *to* *include* *each* *or* *not* *yet* to *the* *next* *child*. *Bound* means each *node* carries a *numeric* **upper** *limit* (not necessarily *tight* but *valid*) on how much **more** *total* *protein* any **feasible** *completion* of that *partial* *assignment* *could* *still* *achieve* *without* *violating* *the* *budget* *constraint* in *the* *current* *model*.

*Best-first* here means: a **priority** **queue** *stores* *live* *nodes* and *pops* a *node* *next* *that* is *favourable* *by* a *heuristic* *related* to the *bound* (implementation: *higher* *bound* *nearer* the *queue* *front*). *Intuitively* *you* *explore* *first* the *branches* *that* *look* *most* *able* to *improve* the *best* *protein* *found* *so* *far*—*so* the *search* *often* *finds* *a* *good* *incumbent* *fast* and *prunes* *more* *aggressively* *later*.

*Pruning* (*fathoming*): if a *partial* *solution* *cannot* *even* in *a* *relaxed* (fractional) *fantasy* *beat* the *best* *integer* *feasible* *protein* *already* *known*, the *code* *may* *skip* *extending* *that* *branch* *further* *according* *to* the *rules* in *the* *loop* *and* *bound* *logic* in `branch_and_bound.py`.

### 2.0.4 Why *this* algorithm is **suitable** for NutriApp (design rationale)

**Suitability 1 — Matches the *discrete* *menu* *semantics*.** Real *canteen* *lines* are *“one* *plate* *at* *₹* *X*”* or *one* *combo* *at* a *sticker* *price*; the *0/1* *knapsack* is the *right* *abstraction* *when* *you* *do* *not* *order* *half* a *dosa* *at* the *same* *per-*unit* *price* in *the* *data* *model* *without* *adding* *another* *row*.

**Suitability 2 — *Optimality* (within the model) *vs* a *naïve* *greedy* *rule*.** Sorting *by* *protein* *per* *rupee* and *filling* *the* *budget* *in* *order* is *fast* *but* *not* *guaranteed* *optimal* for *0/1* *knapsack*—*a* *slightly* *worse* *ratio* *item* *might* *free* *exactly* *enough* *rupees* *to* *add* *a* *very* *high*-*protein* *second* *item* *on* the *next* *line*. *B&B* *retains* *a* *systematic* *search* *over* *include* */* *exclude* *while* *cutting* *unpromising* *subtrees*.

**Suitability 3 — *Teachability* and *transparency*.* The *search* *can* *emit* a *graph* *in* *DOT* *form*; *d3*-*graphviz* *can* *draw* *it* in *the* *browser* *as* a *“state* *space* *tree”* *for* *projects* *that* *must* *show* *Design* *and* *Analysis* *of* *Algorithms* *outcomes* *visually* *without* *hand*-*drawing* *in* *PowerPoint* *every* *time*.

**Suitability 4 — *No* *black* *box* *or* *cloud* *LLM* *for* *the* *core* *math*.* *The* *outcome* *is* *reproducible* *from* *open* *code*; *a* *lecturer* *can* *trace* *why* a *dish* *appeared* in *the* *optimal* *set* *by* *inspecting* the *B&B* *edge* *labels* *“with* *X* */* *without* *X*”* *and* the *incumbent* *update* *logic*.

**Suitability 5 — *Practical* *response* *time* for *n* in *dozens*.* *In* *unit* *tests* and *typical* *form* *submissions* *on* a *laptop* *the* *runtime* is *on* the *order* of *milliseconds* to *a* *few* *tenths* *of* a *second*; *suitable* *for* a *synchronous* *HTTP* *request* in *a* *course* *demo* *or* *a* *light* *microservice* *behind* a *small* *Flask* *app*.

**When it is *less* *suitable* (honest* *trade*-*offs*):* If *W* in *rupees* is a *huge* *integer* and *n* is *hundreds*, *a* *well*-*implemented* *dynamic* *programming* *for* the *0/1* *knapsack* *with* *integer* *weights* *can* *beat* *B&B* *in* *worst*-*case* *theory* in *that* *regime*; *if* *n* is *massive* and *true* *optimality* is *less* *important* *than* *speed* *a* *fully* *polynomial* *approximation* *scheme* *(*FPTAS*)* *or* a *tuned* *heuristic* *may* *win*; *if* the *diet* *model* *must* *include* *sodium* *caps* *or* *allergen* *logic*, *the* *formulation* *stops* *being* a *single* *knapsack* *and* *needs* *integer* *linear* *programming* *—* *out* of *scope* *of* the *shipped* *code*.

The following table **summarises** **alternatives** and **how** they **compare** for **this** project’s **goals** (proven optimum for the **0/1** *model* + **educational** *tree* + **low** *dependency* *footprint*):

| Approach | What it does | Good for | Less good for (here) |
|----------|----------------|----------|------------------------|
| **Brute 2ⁿ** | Enumerate all subsets, pick best | Tiny *n* in a proof-of-concept | *Slow* *or* *unsuitable* for *canteen* *menus* *with* *even* *30* *lines* in *a* *naïve* *Python* *loop* without *aggressive* *bit* *optimisation* |
| **Greedy by *p*/*w*** | Take items in sort order until money runs out | *Very* *fast* *O*(*n* log *n*), *intuitive* | **Not** *guaranteed* *optimal* for *0/1* *—* the *entire* *reason* *B&B* *is* *used* *instead* in *teaching* *quality* *optimiser* *demos* |
| **Dynamic programming 0/1** | *Pseudopolynomial* in *O*(*n* *W*)-style *formulations* *with* *integer* *W* | *W* *small* in *an* *integer* *cent* or *paise* *version*; *tight* *theoretical* *time* in *that* *model* | *This* *repo* *uses* *float* *rupees* *and* *wants* the *B&B* *tree* *artefact*; *a* *DP* *is* a *separate* *roadmap* *item* |
| **Metaheuristics (GA, SA, *etc.*)** | Heuristic *search* with *tuning* | *Very* *large* *n* *with* *soft* *real* *time* | **No* *proven* *optimum* *for* *the* *0/1* *model* *unless* *you* *embed* *exact* *repair* *steps*; *worse* *for* a *“prove* *the* *algorithm* *course*”* *narrative* |
| **Best-first B&B (chosen)** | *Exact* (under *correct* *implementation* *and* *fathoming* *theory* *on* the *model*) *on* the *0/1* *instance*; *emits* *a* *search* *tree* *for* *teaching* | *Matches* the *0/1* *knapsack*; *produces* *a* *visual* *and* a *runnable* *Python* *module* in *a* *single* *course* *project* *scope* | *Worst*-*case* *exponential* *n*; *thread*-*safety* *if* *globals* *in* the *module* (see Section 2.7.2) |

### 2.0.5 Mini *walkthrough* (three *items*, *toy* *numbers*)

*This* *paragraph* *walks* a *reader* *through* the *meaning* of the *reduction* *without* *requiring* *Python*; *it* is *illustrative* *only* and *not* a *diet* *recommendation*.

Suppose *W* = 10 *₹* and *after* *sort* *we* *have* *three* *rows* in *order* *A*, *B*, *C* *with* (*price*, *protein*): (4, 30), (5, 25), (6, 20). *Any* *feasible* *subset* *has* a *vector* of *0/1* *choices* *in* *that* *order*; *B&B* *tries* *“with* *A* */* *without* *A*”* *at* the *root*, *then* *for* *each* *live* *node* *tries* *“with* *B* */* *without* *B*”* *on* the *child* *that* *still* *has* a *chance* *to* *beat* the *best* *protein* *so* *far* *according* *to* the *bound* *function*. *A* *greedy* *“take* *A* *then* *the* *next* *by* *ratio* *until* *money* *runs* *out*”* *may* *or* *may* *not* *match* the *B&B* *optimum* *—* the *B&B* *code* is *the* *reference* in *this* *project* for *“best* *0/1* *subset* *under* *W*”* in *toy* *tests*.

### 2.0.6 Mapping to *implementation* *symbols* in *`branch_and_bound.py`* (reader’s *cheat* *sheet*)

*Field* *`limit` →* *W*; *`detail`* *→* *parsed* *to* *lists*; *`profit`* in *`Node` *→* *cumulative* *protein*; *`weight`* in *`Node` *→* *cumulative* *price*; *`get_bound` *→* *upper* *bound*; *`PriorityQueue` *→* *best*-*first* *ordering* *by* *bound*; *`g edge`* *in* *Graphviz *→* *with* *or* *without* *a* *dish* *at* a *search* *depth*.

This *mapping* *matters* *for* *students* *who* *open* *the* *code* *after* *reading* the *food* *language* in *the* *UI* *so* *they* *do* *not* *confuse* *grams* of *protein* with *rupees* when *trading* *variable* *names* from *textbooks* *that* *call* *everything* *“value”* and *“weight”* in *the* *abstract* *knapsack* *sense*.

### 2.0.7 One-paragraph examination summary (memorisable)

NutriApp uses **best-first branch-and-bound** to solve a **0/1 knapsack** in which **capacity** is the **rupee budget**, **weights** are **prices in ₹**, and **values** are **protein in grams**. Items are **pre-sorted** by **protein per rupee** to **tighten** upper bounds. The search **builds** a **state-space tree** for **pedagogy**. The method is **suitable** because it **matches** discrete “**order or not** at the **listed** price” semantics, **targets** an **optimal** 0/1 solution **unlike** a **naïve greedy** by ratio alone, and remains **transparent** and **reproducible** for a **Design and Analysis of Algorithms** project—unlike black-box **heuristics** or **ML** that do not, by themselves, return a **verifiable optimum** of this **stated** model.

### 2.0.8 *Figure* *reference* (architecture *tied* to the *same* *algorithm*)

The *Mermaid* *figures* in *Sections* *2.2* *and* *2.3* (logical *layering* and *request* *sequence*) *are* *about* *where* the *B&B* *call* *sits* *in* the *Flask* *life* *cycle*; *Figure* *3* in *Section* *2.5* *is* *the* *state* *space* *shape* *for* the *B&B* *narrative* *above*.

---

## 2.1 Requirements and Use Cases (summary)

| ID | Requirement | Notes |
|----|-------------|--------|
| R1 | User submits a **non-empty** **budget** and a **non-empty** **menu** | **HTML5** `required` on form fields; **server** re-validates. |
| R2 | System returns **optimal** total **protein**, **name** of **dishes** in the **optimal** **subset**, and **measured** time | **Guaranteed** for **correct** **0/1** model **if** the **algorithm** **terminates** (it **always** does for **finite** n). |
| R3 | **Search** **tree** **export** for **visualisation** | **Should**; **fails** **softly** on **client** if **script** or **WASM** **blocked**. |
| R4 | **Parse** / **value** **errors** **return** **200** with **red** **alert** **and** **no** **500** for **foreseen** **exceptions** | **Must** for **usability** and **test** **stability**. |
| R5 | **Textarea** must accept **plain** `\\n` newlines (Unix style) from the browser | **Solved** by **splitting** on lines first; a legacy path that only normalised `\\r\\n` was **buggy** and has been **replaced**. |

## 2.2 High-Level Architecture

*Figure 1: Logical architecture (conceptual).*

```mermaid
flowchart LR
    subgraph Client
        B[Web browser]
    end
    subgraph Server["Flask application"]
        R[Routes: /, /about, /app]
        S[solve: branch_and_bound]
    end
    B -->|HTTP GET/POST| R
    R --> S
    S -->|HTML + results| B
```

## 2.3 Request–Response Flow (Calculate)

*Figure 2: Sequence for successful calculation.*

```mermaid
sequenceDiagram
    participant U as User
    participant F as Flask /app
    participant B as branch_and_bound.solve
    U->>F: POST limit, detail (textarea)
    F->>B: parse + solve
    B-->>F: maxProtein, items[], graph, time
    F-->>U: app.html (results + embedded DOT in pre#resultGraph)
```

## 2.4 Optimisation Model

- **Decision variables:** x_i ∈ {0,1} for each item *i* after items are re-indexed in **non-increasing** order of p_i / w_i.  
- **Objective:** **maximise** ∑_i p_i x_i.  
- **Constraint:** **feasible** set { x ∈ {0,1}^n : ∑_i w_i x_i ≤ W } with w_i, p_i > 0.  
- **Pre-processing:** items are **sorted** by **protein per rupee** (p_i / w_i) in **descending** order so that, when **relaxing** the integrality in the **bound** function, the **most** **favourable** “next grams per rupee” is **used** first—this is the **classical** **strong** **ordering** for **branch-and-bound** on knapsack.

**2.4.1 Upper bound at a node (aligned with `get_bound` in the repository)**  
Each **search node** is a **partial** 0/1 assignment over the **sorted** list: it records **cumulative protein** and **cumulative price** (internal names `profit` and `weight` in the source file), a **level** in the list, a **node number** for graph labelling, and a **list of item indices** where the algorithm chose **“with”** (include). The function `get_bound` returns 0 if the current cumulative price is already at or past the budget *W* on a path that does not need further **fractional** relaxation, or if the next index has passed the end of the list. Otherwise, it **adds** to the current protein a **protein** **ceiling** for the **remaining** rupee capacity, computed as **(remaining budget in rupees) × (protein per rupee at the next item’s slot in the sorted `pPerW` ordering)**. That is a **one-step** **continuous**-style **surrogate** of the best extra protein you could *dream* of if the remaining knapsack could be filled with the *best* marginal **grams per rupee** you have left—an **overestimate** of what any **0/1** completion can do, and therefore a **valid** **upper** **bound** for **fathoming**: if this bound is **not** **strictly** **greater** than the **incumbent** best integer protein, the implementation still **enqueues** children only when their bounds beat `maxProfit` in the `while` loop condition as written, which drives **pruning** **behaviour** in practice. Readers **should** read the C-style `while` and `if` in `branch_and_bound.py` in concert with the lecture definition of B&B, because the exact **fathoming** **policy** is **tied** to the **in-place** `PriorityQueue` **order** and **dequeue** **order**.

**2.4.2 Naming: `profit` and `weight` in code**  
Throughout `branch_and_bound.py`, `profit` **always** means **total** **dietary** **protein** in **grams** (the **value** in the knapsack). `weight` **always** means **cumulative** **rupee** **spend** (the **size** in the knapsack). The **form** field `limit` becomes **W** in code. This naming matches classic textbook C/Java knapsack listings; the report uses **protein/price** where **clarity** **matters** for a **food**-domain **audience**.

## 2.5 Best-First Branch and Bound (algorithm narrative)

*Figure 3: State-space idea (one level = one item index).*

```mermaid
flowchart TB
    Root[Root: no items chosen]
    Root -->|with item 1| A[Partial: include 1]
    Root -->|without item 1| B[Partial: exclude 1]
    A -->|with/without| C[...]
    B -->|with/without| D[...]
```

The **main** **loop** **dequeues** a **node** *v* **only** **if** *v*’s **bound** **can** still **improve** on the **current** best **protein** (`maxProfit`). For **eligible** *v*, the **algorithm** **forms** a **“with”** child at **level+1** that **adds** the **next** item’s **protein** to *v*’s **protein** and its **price** to *v*’s **price**; a **“without”** child **reverts** the **protein/price** to *v*’s **own** for that **level** and **reuses** the **exclusion** path. **Both** children get **new** **bounds**; **child** **nodes** are **pushed** to the **queue** if their **bound** still **beats** `maxProfit`. **Whenever** a **“with”** child **satisfies** **price** **≤** *W* and **improves** `maxProfit`, the **incumbent** **and** the **name**-**list** of **included** **items** (by **index** in the **sorted** order) is **updated**. **Parallel** to **search**, **new** **directed** **edges** in the **graphviz** object **stringify** the **B&B** **tree** with **node** **labels** that **include** `ub`, `v` (protein), `w` (price), and a **node** number for **uniqueness** in the **layout** (because the **string** form of a **node** in **graphviz** must be **unique** in this **ad-hoc** **export**). **Edge** **labels** are **with** *dish* / **without** *dish* for **traceability** in **tutorials** **about** the **0/1** **decision** at **that** **depth**.

**2.5.1 Priority queue and “best-first”**  
The `PriorityQueue` class **is** a **custom** list-backed **queue** in which `enqueue` **scans** for the **position** to **insert** a **new** **node** so that **higher** `bound` **values** are **nearer** the **front** in **non-increasing** order of **bound**; `dequeue` **pops** from **index** **0**. This **gives** a **“best** **first”** **exploration** **relative** to the **heuristic** **order** in **which** **partial** **solutions** **are** **believed** **most** **promising** **for** **raising** the **protein** **ceiling** **fast**, **reducing** **wasted** **work** in **poor** **branches** **(empirically)**, even though the **true** **complexity** **class** of **0/1** knapsack **is** not **changed** in **worst** **case**.

**2.5.2 Correctness in scope**  
The repository ships a **teaching-style** B&B: it does not implement **dynamic programming** or an **FPTAS**. It returns a **feasible** 0/1 **subset** and a protein total consistent with the search’s `maxProfit` update rule. A **formal** proof of **global** optimality would align the fathoming rules with standard knapsack B&B in the **literature** (Kellerer *et al.*) [1]. In this work, **correctness** on small instances is **asserted** in **regression** tests with **hand-computed** optima (`tests/test_branch_and_bound.py`).

*Figure 4: Data structures (implementation view).*

| Component | Role |
|-----------|------|
| `PriorityQueue` | Enqueue by high **bound**; dequeue FIFO among structure |
| `Node` | level, profit, weight, bound, id, list of item indices |
| `get_bound` | Relaxes remaining capacity with best protein-per-rupee rate from next index |

## 2.6 Design Decisions

| Decision | Rationale |
|----------|-----------|
| **Flask** | Lightweight, Jinja2 templates, fast to deploy |
| **Line-based input + `rsplit(', ', 2)`** | **Robust** to newline from browsers; **names** with commas still parse |
| **graphviz (Python) + d3-graphviz (browser)** | Exports **DOT** string; **optional** client render |

## 2.7 Computational character and engineering trade-offs

**2.7.1 Asymptotic and practical runtime**  
The 0/1 knapsack is **weakly NP-hard**. In the **worst** case, B&B can still require **exponential** work in *n*; for the **canteen-scale** menus the UI targets, **empirical** runtimes in this project are **low** (milliseconds) when data are not pathological, because **bound** ordering and the **pPerW** relaxation shrink the **explored** set. For **larger** *n* or **adversarial** numbers, a **pseudopolynomial** DP (with **discrete** rupee or paise budget) or an **FPTAS** would be a **separate** deliverable. The present choice stays with B&B to preserve the **educational** state-space **tree** in the browser.

**2.7.2 Memory, state, and the web**  
The solver uses **module-level** `N`, `W`, and lists for `w`, `p`, `pPerW` that are **re-set** at the start of every `solve` call, which is **adequate** for a **single-threaded** **development** server. A **high-throughput** production setting would use **isolated** **state** (or **re-entrant** **code** with **no** **globals**) so that **concurrent** **POST** requests in **shared** **workers** do not **race**. That **refactor** is noted as a **Deployment**-grade concern rather than a **learning**-mode defect.

**2.7.3 Failure modes the engineering mitigated**  
- **Textarea** parsing: **per-line** splits handle **plain** `\n` from browsers; legacy comma-split only after `\r\n` replacement is **replaced** to stop **fused** rows.  
- **ValueError** from malformed lines: **caught** in the route, **re-rendered** with a Bootstrap `alert` (HTTP 200, no uncaught 500 in normal validation paths).  
- **Graph** JavaScript: **guarded** in `static/scripts/scripts.js` so **GET** `/app` and error pages without `#resultGraph` do **not** break the page in the **console**.

---

# Chapter 3: Implementation & Testing

## 3.1 Experimental Setup

**Table 1: Software and tools**

| Category | Item | Version / note |
|----------|------|----------------|
| **Language** | Python | 3.10+ (3.13 used in test runs) |
| **Web framework** | Flask | 2.2.2 (see `requirements.txt`) |
| **Templating** | Jinja2 | Bundled with Flask |
| **Graph (server)** | graphviz (PyPI) | 0.20.1; **System** `dot` optional for non-browser export |
| **Graph (client)** | d3, @hpcc-js/wasm, d3-graphviz | Loaded from CDN in `base.html` |
| **Styling** | Bootstrap 5.2, custom CSS | `static/styles/styles.css` |
| **Test runner** | pytest | 7.2.1 |
| **OS** | macOS (darwin) | Representative dev environment |

**Hardware (typical):** x64/ARM64 laptop, 8+ GB RAM; **no** GPU requirement.

**Repository layout (core):** `app.py` (app factory/entry), `handlers/routes.py`, `modules/branch_and_bound.py`, `templates/`, `static/`, `tests/`.

**Network and ports.** The development server in `app.py` listens on a fixed port (default 8000). If that port is in use, start Flask on another port (`flask run --port=...`) and use the same base URL in the browser and in `curl` smoke tests.

## 3.2 Results (Test Cases and Outputs)

### 3.2.1 Automated test suite and rationale

`tests/test_branch_and_bound.py` calls `solve` in isolation (no HTTP). It encodes several small knapsack instances as multiline `detail` strings, using `\r\n` in some cases and `\n` in others, to mirror line endings from real browser textareas. Assertions lock the **optimal total protein** and the **returned** list of **dish labels** (A, B, C, …). A dedicated regression test repeats one canonical instance with **Unix newlines only**; an older design that only normalised `\r\n` and then split the whole field on `", "` would **fuse** two lines into an invalid token and break `float()`—the current **per-line** parser and **right-split** on the last two commas avoid that class of error.

`tests/test_routes.py` adds: `test_index` (`GET` / → 200) and `test_app_post_calculate` (`POST` /app with a three-line menu, body must include “Results” and “Maximum total protein” and not “Internal Server Error”). This is a lightweight **integration** check, not a full Selenium E2E suite; optional CI is described in `.github/workflows` if enabled in a fork.

**Table 2: High-level test inventory**

| Area | What is validated | A failure often indicates… |
|------|------------------|-----------------------------|
| `test_bnb` | Optimal protein and dish set for synthetic A–D / A–E data | Regression in B&B, sorting, or **parsing** |
| `\n` only case | Same optimum as a known case with **`\n` newlines** | **Textarea** parsing for real browser `POST` |
| `test_routes` | `GET` / and `POST` /app, key substrings in HTML | Flask route or Jinja2 template out of sync |
| Manual (browser) | d3 + WASM draws the state-space tree | CDNs, WASM blocked, or ad filters |

**Command (expected: all `PASSED`):** `.venv/bin/pytest tests/ -v` after `pip install -r requirements.txt` in the venv.

### 3.2.2 Analytical example and `curl` smoke test

**Table 3: First 4-item canonical instance (synthetic, not a diet prescription)**

| Line | Item | Price (₹) | Protein (g) |
|------|------|------------|------------|
| 1 | A | 3 | 12 |
| 2 | B | 7 | 42 |
| 3 | C | 5 | 25 |
| 4 | D | 4 | 40 |

For budget *W* = 10, the first test in `test_branch_and_bound.py` expects **65.0 g** total protein with items D and C (see that file for exact `assert` order and ordering). The numbers are **toy** data to **regression-lock** the solver, not nutritional advice.

**Curl (multipart `POST` like a browser form):**

```bash
curl -sS -X POST "http://127.0.0.1:8000/app" \
  -F "limit=200" \
  -F "detail=masala dosa, 70, 6.0
idli sambar, 45, 5.0
chole bhature, 110, 16.0"
```

**Expected:** HTTP 200; HTML containing **Results**, **Maximum total protein** (g), and **Runtime** (s) — the template uses a Jinja2 `format` filter for time to four decimal places. Use the same port as your running Flask process.

### 3.2.3 User-visible behaviour and qualitative checks

- **GET `/app`:** Budget field (₹) and a multiline **menu**; help text in **Indian English**; examples reference Indian dishes. All quantities are user-typed or pasted.  
- **Successful POST:** A **Results** section with maximum protein, a list of **chosen** dish **names** as entered, run time, and a **State space tree** area. The graph shows if d3, WASM, and the embedded DOT work; the DOT string remains in `<pre id="resultGraph">` for inspection when the image does not render.  
- **Validation errors (e.g. bad line):** A red Bootstrap **alert** with the error message, typically with HTTP 200 and no uncaught 500 in the `ValueError` path from the parser.

Optional figures for a printed submission: (1) `/app` form, (2) results with values and, if available, a visible tree, (3) terminal with `pytest` and `curl`. Screenshots are environment-specific and are not required in the Git repository.

---

# Chapter 4: Conclusion & Future Scope

## 4.1 Summary of work and achievements

The project delivered a **full stack** for the stated use case: a **0/1 knapsack** over **rupee prices** and **protein (g)**, solved by **best-first branch-and-bound**; a **Flask** web form in **Indian English** with a **₹** budget and **line-based** menu input; **robust** parsing for **real browser newlines** and **dish** names that contain **commas**; **regression** tests for both the **core** and **HTTP** path; and an **optional** **state-space** **graph** in **Graphviz** **DOT** for teaching. The solution returned is **optimal** for the **0/1** model **as implemented** (see the caveats in Section 2.5.2), not a myopic **greedy** sort-by-protein-per-rupee. pytest-based tests give a **reproducible** evidence set for code review and examination.

## 4.2 Impact on society, environmental sustainability, ethical issues, and compliance

*Society and SDGs (recap):* the tool is **advisory** and **data-driven**: it does not **prescribe** a regional cuisine, it **only** **optimises** a **user-entered** table. The **framing in rupees and Indian-English** copy fits **canteen** and **dhaba**-style use. It does **not** cure **structural** hunger or **replace** a **dietitian**; **public** health outcomes depend on what users **type** in and how institutions **adopt** the tool.

*Environmental footprint:* the runtime is a **stateless** **Python** request with **no** **GPU** or **LLM** training loop; **energy** is **negligible** at **small** **scale** compared to **over-provisioning** a **data** **centre** for **ML**. Any **waste** **reduction** from **less** **impulsive** **group** **ordering** is a **plausible** **indirect** effect but **not** **quantified** in this work.

*Ethics, privacy, compliance:* **(i) Data quality** — **wrong** **protein** or **price** in the textarea **yields** a **formally** **optimal** answer to a **wrong** **model**; the interface should **retain** a **disclaimer** that the app is **not** **medical** advice. **(ii) Privacy** — the **default** app **does** not **store** form bodies in a **database**; production hosts must still **harden** **logs**. **(iii) Accessibility** — a **Hindi** or **bilingual** UI would **broaden** use. **(iv) Regulations** — linking to **FSSAI**-style **or** **allergy** **rules** would **change** the **mathematical** **model** to **constrained** **ILP**; that is **future** work.

## 4.3 Limitations of the work and future scope

The current model is **0/1** (at most **one** unit per **row** at the given price). Repeating a dish is possible only by **duplicating** a **row** in the **textarea** if the **canteen** **pricing** is **truly** **per** **serving** again. The **objective** is **single** (total **protein** in **g**). Adding **sodium** caps, **fibre** targets, or **emissions** would move the project to **integer linear** or **multi-objective** optimisation. When the **budget** *W* in **rupees** (or **paise**) is a **not**-**huge** **integer**, a **pseudopolynomial** **DP** can **scale** better than B&B in some regimes; B&B **remains** **valuable** for **teaching** and for **producing** the **search** **tree** plot. A **server**-**backed** **menu** with **verified** **nutritional** **columns**, **Hindi** **i18n**, and a **mobile**-first **PWA** are **natural** product **extensions** for a **wider** **Indian** **rollout**.

| Current limitation | Concrete extension |
|--------------------|--------------------|
| 0/1, one line per dish type | Unbounded or integer **counts**; **or** **multiple** knapsacks (breakfast / lunch / tiffin) |
| Protein-only | Multi-objective (cost, sodium, *etc.*); **soft** constraints for diet variety |
| User-typed numbers | FSSAI-aligned or **barcode** API with **citation** of **source** |
| B&B (exponential worst case) | **DP** for small integer *W*; **FPTAS** for provable **approximation** on large *n* |
| English UI | Regional **i18n** and **accessible** design |

---

# References

[1] H. Kellerer, U. Pferschy, and D. Pisinger, *Knapsack Problems*, Springer, 2004.  
[2] T. H. Cormen, C. E. Leiserson, R. L. Rivest, and C. Stein, *Introduction to Algorithms*, 3rd ed., MIT Press, 2009. (Standard treatment of knapsack and branch-and-bound.)  
[3] P. J. A. (Pallets), “Flask documentation,” 2022. [Online]. Available: `https://flask.palletsprojects.com/`  
[4] E. R. Gansner, E. Koutsofios, S. C. North, and K.-P. Vo, “A technique for drawing directed graphs,” *Software—Practice and Experience*, 1993. (DOT layout)  
[5] United Nations, “Sustainable Development Goals,” 2015. [Online]. Available: `https://sdgs.un.org/goals`  


---

# Appendix

## A.1 File-to-Component Map and Module Responsibilities

| File | Description |
|------|-------------|
| `app.py` | Instantiates the Flask application object, calls `configure_routes`, and, when run as the main program, starts the development server (host `0.0.0.0`, port 8000 by default). |
| `handlers/routes.py` | Binds URL rules to view functions. The `/app` route dispatches: `GET` returns the empty form; `POST` reads `request.form` fields `limit` and `detail`, invokes `branch_and_bound.solve` inside a `try/except` for `ValueError` and `ZeroDivisionError`, and passes the returned tuple to `app.html` with flags `isSubmit` and, on failure, a user-visible `error` string. |
| `modules/branch_and_bound.py` | **Core**: parsing of multiline user input, construction of the 0/1 knapsack instance, sorting by protein-per-rupee, priority-queue–driven B&B, aggregation of the best total protein and selected item **names** (resolved from the **sorted** order used by the B&B, matching the `detailList` the solver used), and construction of a `graphviz.Digraph` whose edge labels are `with` / `without` plus the dish name at that level. |
| `templates/*.html` | Jinja2 templates: `base.html` provides layout, stylesheets, and scripts; `app.html` contains the form, conditional results block, and a hidden `pre` holding the string form of the graph for the client script. |
| `static/scripts/scripts.js` | Defensive client logic: if `#graph` and `#resultGraph` are missing or empty, the script exits without error (avoids console failures on the initial `GET` or on validation error pages). Otherwise it initialises d3-graphviz and renders the DOT. |
| `tests/test_branch_and_bound.py` | **Unit** tests: multiple fixed instances with hand-verified **optimal** total protein and **exact** set of item labels returned by the solver. |
| `tests/test_routes.py` | **Integration** tests: HTTP status and presence of key phrases in the HTML response for `GET /` and `POST /app`. |

---

*End of report (Markdown).*
