# Kanban Task Board

A Kanban-style task management board where tasks move between four columns: **Todo**, **In Progress**, **Review** and **Done**. Built to practise advanced React state management: deciding where state lives, avoiding duplicated state, and keeping the UI responsive when updates fail.

## Features

- **Four-column board** (Todo, In Progress, Review, Done)
- **Move tasks between columns** as work progresses
- **Optimistic updates with rollback**: the UI updates instantly, and reverts if the update fails
- **Derived counts and filtered views** calculated from a single source of truth
- **Resettable forms** that start fresh each time

## State management concepts

| Concept | How it is applied |
|---------|-------------------|
| Choosing where state lives | Each piece of state sits at the lowest level that needs it |
| State colocation | UI-only state stays inside the component that uses it |
| Lifting state up | Shared board data lives in a common parent |
| Avoiding duplicate state | Tasks are stored once; columns and counts are computed from them |
| Derived state | Column lists and totals are calculated during render, not stored |
| Splitting contexts | Separate contexts so unrelated updates don't re-render everything |
| State update batching | Multiple updates in one handler produce a single re-render |
| Resetting state with `key` | Changing a component's `key` resets its internal state |
| Optimistic updates and rollback | Apply the change first, restore the previous state on failure |

## Tech stack

- React

## Getting started

Requires [Node.js](https://nodejs.org) (LTS).

```bash
git clone https://github.com/TariqKhan122/kanban-task-board.git
cd kanban-task-board
npm install
npm run dev
```
