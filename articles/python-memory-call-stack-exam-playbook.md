---
title: "Python Call Stack, Mutable Defaults & Exam-Ready Patterns"
slug: "python-memory-call-stack-exam-playbook"
url: "https://blackstudy.pages.dev/articles/python-memory-call-stack-exam-playbook"
author: "Tanya Gupta"
authorUsername: "tanyagupta"
summary: "Three contributors unpack how Python binds names, reuses stack frames in recursion, and catches the mutable default trap before university practicals."
subject: "python-programming"
tags: ["python", "call-stack", "recursion", "viva-prep", "bca-notes"]
cover: "/subjects/python-programming.jpg"
coverCredit: "BlackStudy Python Studio · Collab edition"
publishedAt: "2026-12-07T06:30:00.000Z"
updatedAt: "2026-12-07T06:30:00.000Z"
---

Most BCA viva questions on Python do not fail because you forgot syntax. They fail because mental models break on two spots: how names point to objects across stack frames, and why default list parameters remember yesterday's call.

@EngrTarunDilwal and @tarun-kumar teamed up on this walkthrough after comparing 18 practical answer scripts from Semester 3 students. Every section below maps straight to a common 5-mark question.

## Names point to objects, not memory boxes

In C, declaring `int x = 5` reserves a box labelled `x` and drops `5` inside it. Python flips that picture. Every assignment binds a sticky label (`x`) onto an object sitting on the heap.

```python
def append_score(score, bucket=None):
    if bucket is None:
        bucket = []
    bucket.append(score)
    return bucket

sem_a = append_score(84)
sem_b = append_score(91)
print(sem_a, sem_b)  # [84] [91]
```

> Never put a mutable list or dictionary as a default parameter value. Python evaluates function defaults once at `def` time, not on every function call.

## Call stack vs heap object lifetimes

When a recursive Python function calls itself, each active invocation pushes an isolated **frame** onto the CPython call stack holding its own local variable bindings. Meanwhile lists, tuples, and strings live on the heap until reference counts drop to zero.

| Concept | Stack Frame | Python Heap | Viva Keyword |
| :--- | :--- | :--- | :--- |
| Lifetime | Single function call | Until zero references | Reference counting |
| Reassignment (`x = x + 1`) | Rebinds local name | Allocates new int | Rebinding |
| In-place append (`arr.append(v)`) | Keeps same binding | Mutates shared object | Aliasing |
| Recursion guard | Fails at depth ~1000 | Stores active inputs | RecursionError |

Notice why tracing recursion row-by-row saves marks: even if an inner frame rebinds a parameter like `n = n - 1`, caller frames keep pointing at their own integer objects cleanly.

## Tracing mutable defaults safely

Students writing helper utilities with @EngrTarunDilwal often ask why `def add_item(item, cart=[]):` leaks items from one student cart into the next. Because `def` executes once when the module loads, `cart` binds permanently to that original empty list inside the function object's `__defaults__` tuple.

- Check defaults with `fn.__defaults__` in REPL during lab viva demos.
- Use `None` as the sentinel default and allocate inside the body.
- Clone incoming lists with `list(items)` before sorting or popping in place.

## Practical viva checklist before lab submission

Verified against university marking schemes reviewed with @tarun-kumar: keep answers short, name the exact Python mechanism first, and draw one tiny reference diagram alongside code.

1. Explain `is` vs `==` in one line: identity (`id(a) == id(b)`) versus structural value equality.
2. State why small integers (`-5` to `256`) share identities in CPython without relying on caching behaviour in exam logic.
3. Show how `copy.copy()` duplicates outer containers while `copy.deepcopy()` decouples nested lists cleanly.

Once those three checks click, tricky alias bugs turn into predictable diagrams instead of guesswork under timer pressure.

