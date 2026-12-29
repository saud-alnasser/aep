---
when: rows of data are joined, cleaned or counted for an answer, or a model is trained or scored: a pipeline, a notebook, a forecast, a classifier
checked: 2026-12-28
---
# Data and learning models

- **Way:** prove it.
- **How sure:** the leak is measured. Joins, meanings and repeated tries are a judgement from practice.

## First

- What will be decided with the answer, and what each word means: who is an "active user", in which time zone does a day end?
- Data set aside before anyone looks at it, and opened once, at the end.
- A simple answer to beat: the last value, the average, the most common class. Often it is good enough.
- Look at fifty raw rows with your own eyes.

## How it fails

- The answer leaks into the training: a field that is only filled in afterwards, the same customer on both sides, a mean taken over everything, the future used to predict the past. **A score that is surprisingly good is a leak until shown otherwise.** Split by time or by customer, not by row.
- Rows vanish or double in a join, and nothing complains. Count them before and after each step, and say why the number changed.
- A field has the right name and another meaning. Ask what fills it.
- It was tried in forty ways and the best is shown. Say how many were tried.
- Live, a value is worked out in another way than it was for the training, and the model is wrong without an error. One piece of code for both.
- It cannot be run again: a cell was run out of order, a seed or a version is missing.

## Look at it

Is the result plausible? The person knows the size it should have. The number stands beside a second way of getting to it.

## Try it in seconds

A fixed small sample through the whole pipeline. Then the full run, whose totals are compared with the source.

## Sources

- [Split first, learn afterwards](https://scikit-learn.org/stable/common_pitfalls.html)
- [Splits by group and by time](https://scikit-learn.org/stable/modules/cross_validation.html)
- [Training and live use that differ: rules 29 and 37](https://developers.google.com/machine-learning/guides/rules-of-ml)
- [Silent failures of agents in data science](https://arxiv.org/html/2610.14115v1)
