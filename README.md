<!-- learn-with-phoebe hub banner -->
> ### 📚 Part of [**Learn with Phoebe**](https://phoebefu6.github.io/learn-with-phoebe/)
> The shelf of 177 free, hands-on courses on AI, data, and the craft around them. **[Browse every course ↗](https://phoebefu6.github.io/learn-with-phoebe/)**
<!-- /learn-with-phoebe hub banner -->

# Learn Command Line with Phoebe

"Command Line for Data People": the terminal every other course assumes, taught to data people.
Six 45-minute sessions: where you are and what a command touches, pipes and filters, the
environment and PATH, scripts and cron, the commands other courses type without explaining, and a
pipe bench.

The bench is a sandboxed shell simulator in the browser (`assets/cln-live.js`). Nothing runs on the
learner's computer. It holds Ferncastle, a constructed online kitchenware shop whose order export is
made of derived, masked rows of the Olist Brazilian E-Commerce Public Dataset (Kaggle,
olistbr/brazilian-ecommerce, CC BY-NC-SA 4.0), shared with learn-excel-sheets-with-phoebe.

Static site, no build step. Data: `python3 -I materials/build-cln-data.py .` regenerates
`assets/cln-data.js` from `materials/ferncastle/`. Check: `python3 -I materials/compare-ladder.py .`
(browser engine in node against an independent Python reference, by value).

By Phoebe Fu.
