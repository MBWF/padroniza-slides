-- CreateTable
CREATE TABLE "Template" (
    "id" TEXT NOT NULL,
    "curso" TEXT NOT NULL,
    "turma" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Material" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "disciplina" TEXT NOT NULL,
    "temaAula" TEXT NOT NULL,
    "nomeProfessor" TEXT NOT NULL,
    "linkedin" TEXT NOT NULL,
    "agradecimento" TEXT NOT NULL,
    "ajusteTitulo" BOOLEAN NOT NULL DEFAULT true,
    "ajusteTexto" BOOLEAN NOT NULL DEFAULT true,
    "footerImagens" BOOLEAN NOT NULL DEFAULT true,
    "arquivoOriginal" TEXT NOT NULL,
    "arquivoPadronizado" TEXT,
    "previewDir" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pendente',
    "erroMsg" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Material_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Template_curso_turma_key" ON "Template"("curso", "turma");

-- AddForeignKey
ALTER TABLE "Material" ADD CONSTRAINT "Material_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "Template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
