import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { CategoryForm } from '../components/categories/CategoryForm.jsx';
import { DeleteCategoryDialog } from '../components/categories/DeleteCategoryDialog.jsx';
import { Button, IconButton } from '../components/common/Button.jsx';
import { Card } from '../components/common/Card.jsx';
import { CategoryIcon, PageHeader } from '../components/common/Display.jsx';
import { useFinance } from '../hooks/useFinance.js';
import { categoryUsage, isFallbackCategory } from '../services/financeOperations.js';

const SECTIONS = [
  { type: 'expense', title: 'Expense categories' },
  { type: 'income', title: 'Income categories' },
];

export default function Categories() {
  const { state } = useFinance();
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  return (
    <>
      <PageHeader title="Categories" subtitle="Organize transactions your way">
        <Button icon={Plus} onClick={() => setDialog({ mode: 'form' })}>Create category</Button>
      </PageHeader>
      <div className="stack">
        {SECTIONS.map(({ type, title }) => {
          const categories = state.categories.filter((category) => category.type === type);
          return (
            <Card key={type} title={title} subtitle={`${categories.length} categories`} data-testid={`categories-${type}`}>
              <ul className="category-grid">
                {categories.map((category) => {
                  const { transactions } = categoryUsage(state, category.id);
                  return (
                    <li key={category.id} data-testid="category-item">
                      <CategoryIcon category={category} />
                      <span className="row-text">
                        <span>{category.name}</span>
                        <small>
                          {transactions ? (
                            <Link to={`/transactions?category=${category.id}`}>{transactions} {transactions === 1 ? 'transaction' : 'transactions'}</Link>
                          ) : (
                            'Not used yet'
                          )}
                        </small>
                      </span>
                      <IconButton icon={Pencil} size={16} label={`Edit ${category.name}`} onClick={() => setDialog({ mode: 'form', category })} />
                      {isFallbackCategory(category.id) ? (
                        <span className="tag" title="Catches records when another category is deleted">Built in</span>
                      ) : (
                        <IconButton icon={Trash2} size={16} label={`Delete ${category.name}`} onClick={() => setDialog({ mode: 'delete', category })} />
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          );
        })}
      </div>
      {dialog?.mode === 'form' && <CategoryForm category={dialog.category} onClose={close} />}
      {dialog?.mode === 'delete' && <DeleteCategoryDialog category={dialog.category} onClose={close} />}
    </>
  );
}
