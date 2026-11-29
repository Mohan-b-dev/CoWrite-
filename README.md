# CoWrite

CoWrite is a collaborative document editor with a React frontend and Spring Boot API.

## Requirements

- Java 17 or later
- Maven 3.9 or later
- Node.js 20 or later

## Run locally

Start the backend:

```powershell
cd backend
mvn spring-boot:run
```

In another terminal, start the frontend:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The backend runs on http://localhost:8080 and stores local data in an H2 database under `backend/data`.

Create an account in the app to start using documents.

Documents autosave and synchronize collaborator edits in real time. Yjs merges concurrent edits so collaborators do not have to choose which draft to keep.
