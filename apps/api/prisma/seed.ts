import { PrismaClient } from '../src/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env['DATABASE_URL'] ?? 'postgresql://postgres:postgres@localhost:5432/mbx_padroniza';
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const templates = [
  { curso: 'MBA em Compliance & ESG', turma: '2025.1', filePath: 'templates/CESG-2025.1.pptx' },
  { curso: 'Template Coringa', turma: '2025.1', filePath: 'templates/CORINGA-2025.1.pptx' },
  { curso: 'MBA em Data Science e Analytics', turma: '2025.1', filePath: 'templates/DS-2025.1.pptx' },
  { curso: 'MBA em Data Science Avançado', turma: '2025.1', filePath: 'templates/DSA-2025.1.pptx' },
  {
    curso: 'MBA em Data Science e Inteligência Artificial',
    turma: '2025.1',
    filePath: 'templates/DSIA-2025.1.pptx',
  },
  { curso: 'MBA em Educação Inclusiva e Diversidade', turma: '2025.1', filePath: 'templates/ED-2025.1.pptx' },
  { curso: 'MBA em Economia, Investimentos e Banking', turma: '2025.1', filePath: 'templates/EIB-2025.1.pptx' },
  { curso: 'MBA em Engenharia de Software', turma: '2025.1', filePath: 'templates/ENGS-2025.1.pptx' },
  { curso: 'MBA em Gestão Escolar', turma: '2025.1', filePath: 'templates/ESC-2025.1.pptx' },
  { curso: 'MBA em ESG e Negócios Sustentáveis', turma: '2025.1', filePath: 'templates/ESGNS-2025.1.pptx' },
  { curso: 'MBA em Finanças e Controladoria', turma: '2025.1', filePath: 'templates/FC-2025.1.pptx' },
  { curso: 'MBA em Gestão de Negócios', turma: '2025.1', filePath: 'templates/GN-2025.1.pptx' },
  {
    curso: 'MBA em Gestão de Negócios Digitais e Inteligência Artificial',
    turma: '2025.1',
    filePath: 'templates/GNDIA-2025.1.pptx',
  },
  { curso: 'MBA em Gestão de Pessoas', turma: '2025.1', filePath: 'templates/GP-2025.1.pptx' },
  { curso: 'MBA em Gestão de Projetos', turma: '2025.1', filePath: 'templates/GPRO-2025.1.pptx' },
  { curso: 'MBA em Gestão Tributária', turma: '2025.1', filePath: 'templates/GT-2025.1.pptx' },
  { curso: 'MBA em Gestão de Vendas', turma: '2025.1', filePath: 'templates/GV-2025.1.pptx' },
  { curso: 'MBA em Marketing', turma: '2025.1', filePath: 'templates/MKT-2025.1.pptx' },
  {
    curso: 'MBA em Neurociência e Aprendizagem na Educação',
    turma: '2025.1',
    filePath: 'templates/NAE-2025.1.pptx',
  },
];

async function main() {
  for (const t of templates) {
    await prisma.template.upsert({
      where: { curso_turma: { curso: t.curso, turma: t.turma } },
      update: { filePath: t.filePath },
      create: t,
    });
  }
  console.log(`Seeded ${templates.length} templates.`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
