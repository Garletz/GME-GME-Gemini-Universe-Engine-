FROM python:3.11-slim
WORKDIR /app

# ChromaDB needs build tools for native extensions
RUN apt-get update && apt-get install -y --no-install-recommends build-essential && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
EXPOSE 8080
ENV EMBEDDING_DIM=768
ENV MEMORY_TOP_K=5

CMD ["python", "main.py"]
