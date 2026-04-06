import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env['DATABASE_URL'] ?? 'postgresql://postgres:postgres@localhost:5432/mbx_padroniza';
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const templates = [
  { curso: 'MBA em Compliance & ESG', turma: '2025.1', filePath: 'storage/templates/CESG-2025.1.pptx' },
  { curso: 'Template Coringa', turma: '2025.1', filePath: 'storage/templates/CORINGA-2025.1.pptx' },
  { curso: 'MBA em Data Science e Analytics', turma: '2025.1', filePath: 'storage/templates/DS-2025.1.pptx' },
  { curso: 'MBA em Data Science Avançado', turma: '2025.1', filePath: 'storage/templates/DSA-2025.1.pptx' },
  {
    curso: 'MBA em Data Science e Inteligência Artificial',
    turma: '2025.1',
    filePath: 'storage/templates/DSIA-2025.1.pptx',
  },
  { curso: 'MBA em Educação Inclusiva e Diversidade', turma: '2025.1', filePath: 'storage/templates/ED-2025.1.pptx' },
  { curso: 'MBA em Economia, Investimentos e Banking', turma: '2025.1', filePath: 'storage/templates/EIB-2025.1.pptx' },
  { curso: 'MBA em Engenharia de Software', turma: '2025.1', filePath: 'storage/templates/ENGS-2025.1.pptx' },
  { curso: 'MBA em Gestão Escolar', turma: '2025.1', filePath: 'storage/templates/ESC-2025.1.pptx' },
  { curso: 'MBA em ESG e Negócios Sustentáveis', turma: '2025.1', filePath: 'storage/templates/ESGNS-2025.1.pptx' },
  { curso: 'MBA em Finanças e Controladoria', turma: '2025.1', filePath: 'storage/templates/FC-2025.1.pptx' },
  { curso: 'MBA em Gestão de Negócios', turma: '2025.1', filePath: 'storage/templates/GN-2025.1.pptx' },
  {
    curso: 'MBA em Gestão de Negócios Digitais e Inteligência Artificial',
    turma: '2025.1',
    filePath: 'storage/templates/GNDIA-2025.1.pptx',
  },
  { curso: 'MBA em Gestão de Pessoas', turma: '2025.1', filePath: 'storage/templates/GP-2025.1.pptx' },
  { curso: 'MBA em Gestão de Projetos', turma: '2025.1', filePath: 'storage/templates/GPRO-2025.1.pptx' },
  { curso: 'MBA em Gestão Tributária', turma: '2025.1', filePath: 'storage/templates/GT-2025.1.pptx' },
  { curso: 'MBA em Gestão de Vendas', turma: '2025.1', filePath: 'storage/templates/GV-2025.1.pptx' },
  { curso: 'MBA em Marketing', turma: '2025.1', filePath: 'storage/templates/MKT-2025.1.pptx' },
  {
    curso: 'MBA em Neurociência e Aprendizagem na Educação',
    turma: '2025.1',
    filePath: 'storage/templates/NAE-2025.1.pptx',
  },
];

async function main() {
  for (const t of templates) {
    await prisma.template.upsert({
      where: { curso_turma: { curso: t.curso, turma: t.turma } },
      update: {},
      create: t,
    });
  }
  console.log(`Seeded ${templates.length} templates.`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
