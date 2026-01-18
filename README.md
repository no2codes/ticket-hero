# TicketHero — Discord Ticket Bot

A production ready Discord ticket system designed to manage support workflows at scale.

TicketHero is actively deployed in a large Discord server and handles real user traffic, providing structured ticket creation, moderation workflows, and persistent ticket storage.

---

## ✨ Features

- Slash-command based ticket creation
- Private ticket channels per user
- Staff accept / close workflows
- Persistent ticket storage (PostgreSQL)
- Configurable ticket messages and prompts
- Permission-safe channel handling
- Production logging and error handling
- Designed for large Discord communities

---

## 🏗 Architecture Overview

1. Discord interaction is received
2. Command router resolves the handler
3. Ticket logged to Database

The bot maintains a clear separation between:

- command handling
- ticket lifecycle logic
- database access
- configuration and messaging

---

## 🧰 Tech Stack

- **Runtime:** Deno
- **Language:** TypeScript
- **Discord API:** discord.js
- **Database:** PostgreSQL
- **Deployment:** Docker (Optional)
- **Config:** JSON-based message templates

---

## 📁 Project Structure

```
src/
├── commands/        # Slash commands (open, close, accept)
├── handlers/        # Command & ticket routing
├── lib/             # Database & logging utilities
├── config/          # Ticket messages and prompts
├── constants/       # Shared constants
├── types/           # Extended Discord client types
└── index.ts         # Application entry point

sql/
└── schema.sql       # Database schema
```

---

## 🚀 Running Locally

### Requirements

- PostgreSQL
- Discord bot token

### Setup

```bash
cp .env.example .env
```

### Start

```bash
deno task dev
```

## 🧪 Ticket Workflow

1. User opens a ticket via slash command
2. Private channel is created
3. Staff can accept the ticket
4. Conversation is logged
5. Ticket is closed and archived
