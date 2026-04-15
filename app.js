class PretamigoApp {
    constructor() {
        this.state = {
            clients: JSON.parse(localStorage.getItem('pa_clients')) || [],
            loans: JSON.parse(localStorage.getItem('pa_loans')) || [],
            payments: JSON.parse(localStorage.getItem('pa_payments')) || [],
            view: 'dashboard',
            searchQuery: ''
        };
        // Migration: ensure clients have new fields
        this.state.clients = this.state.clients.map(c => ({
            ...c,
            address: c.address || '',
            guarantor_name: c.guarantor_name || '',
            guarantor_phone: c.guarantor_phone || '',
            contact_name: c.contact_name || '',
            contact_phone: c.contact_phone || ''
        }));
        this.init();
    }

    init() {
        this.render();
        window.addEventListener('popstate', () => this.render());
    }

    save() {
        localStorage.setItem('pa_clients', JSON.stringify(this.state.clients));
        localStorage.setItem('pa_loans', JSON.stringify(this.state.loans));
        localStorage.setItem('pa_payments', JSON.stringify(this.state.payments));
    }

    setView(view) {
        this.state.view = view;
        this.state.searchQuery = ''; // Reset search on view change
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
            if (item.id === `btn-${view}`) item.classList.add('active');
        });
        this.render();
    }

    // --- Modal System ---
    showModal(title, contentHtml) {
        const overlay = document.getElementById('modal-overlay');
        const content = document.getElementById('modal-content');
        
        content.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2rem;">
                <h2 style="font-size: 1.5rem; font-weight: 700;">${title}</h2>
                <button onclick="app.closeModal()" style="background: none; border: none; color: var(--text-muted); cursor: pointer;">
                    <i data-lucide="x"></i>
                </button>
            </div>
            ${contentHtml}
        `;
        
        overlay.classList.add('active');
        if (window.lucide) lucide.createIcons();
    }

    closeModal() {
        document.getElementById('modal-overlay').classList.remove('active');
    }

    // --- State Actions ---
    addClient(clientData) {
        const client = {
            ...clientData,
            id: Date.now().toString(),
            createdAt: new Date().toISOString()
        };
        this.state.clients.push(client);
        this.save();
        this.closeModal();
        this.setView('clients');
    }

    addLoan(loanData) {
        const loan = {
            ...loanData,
            id: Date.now().toString(),
            status: 'active',
            balance: parseFloat(loanData.totalAmount),
            payments: [],
            createdAt: new Date().toISOString()
        };
        this.state.loans.push(loan);
        this.save();
        this.closeModal();
        this.setView('loans');
    }

    addPayment(paymentData) {
        const payment = {
            ...paymentData,
            id: Date.now().toString(),
            date: new Date().toISOString()
        };
        this.state.payments.push(payment);
        
        const loan = this.state.loans.find(l => l.id === payment.loanId);
        if (loan) {
            loan.balance -= parseFloat(payment.amount);
            if (loan.balance <= 0) {
                loan.balance = 0;
                loan.status = 'paid';
            }
        }
        
        this.save();
        this.closeModal();
        this.render();
    }

    handleSearch(query) {
        this.state.searchQuery = query.toLowerCase();
        this.render();
    }

    // --- Rendering Logic ---
    render() {
        const container = document.getElementById('view-container');
        container.innerHTML = '';
        container.className = 'main-content animate-fade';

        switch(this.state.view) {
            case 'dashboard': this.renderDashboard(container); break;
            case 'clients': this.renderClients(container); break;
            case 'loans': this.renderLoans(container); break;
            case 'payments': this.renderPayments(container); break;
            case 'billing': this.renderBilling(container); break;
            default: this.renderDashboard(container);
        }
        
        if (window.lucide) lucide.createIcons();
    }

    renderDashboard(container) {
        const totalCapital = this.state.loans.reduce((acc, l) => acc + parseFloat(l.amount), 0);
        const totalToCollect = this.state.loans.reduce((acc, l) => acc + parseFloat(l.totalAmount), 0);
        const collected = this.state.payments.reduce((acc, p) => acc + parseFloat(p.amount), 0);
        const pendingValue = totalToCollect - collected;

        container.innerHTML = `
            <header>
                <div>
                    <h1 style="font-size: 2rem; font-weight: 700;">Resumen General</h1>
                    <p style="color: var(--text-muted);">Bienvenido al Sistema de Gestión Pretamigo.</p>
                </div>
            </header>

            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-label">Capital Prestado</div>
                    <div class="stat-value">$${totalCapital.toLocaleString()}</div>
                    <div class="stat-trend trend-up"><i data-lucide="trending-up"></i> Activo</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Total c/ Intereses</div>
                    <div class="stat-value">$${totalToCollect.toLocaleString()}</div>
                    <div class="stat-trend"><i data-lucide="info"></i> Proyección</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Total Recaudado</div>
                    <div class="stat-value" style="color: var(--secondary);">$${collected.toLocaleString()}</div>
                    <div class="stat-trend trend-up"><i data-lucide="check-circle"></i> Flujo</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Pendiente</div>
                    <div class="stat-value" style="color: var(--accent);">$${pendingValue.toLocaleString()}</div>
                    <div class="stat-trend trend-down"><i data-lucide="alert-circle"></i> En Cartera</div>
                </div>
            </div>

            <div class="section-title">Últimos Movimientos</div>
            <div class="card">
                ${this.state.payments.length === 0 ? 
                    `<p style="color: var(--text-muted); text-align: center; padding: 2rem;">No hay actividad reciente.</p>` :
                    `<table style="width: 100%; border-collapse: collapse;">
                        ${this.state.payments.slice(-5).reverse().map(p => {
                            const loan = this.state.loans.find(l => l.id === p.loanId);
                            const client = loan ? this.state.clients.find(c => c.id === loan.clientId) : null;
                            return `
                                <tr>
                                    <td style="padding: 1rem; border-bottom: 1px solid var(--glass-border);">${new Date(p.date).toLocaleDateString()}</td>
                                    <td style="padding: 1rem; border-bottom: 1px solid var(--glass-border); font-weight: 500;">${client ? client.name : 'Desc'}</td>
                                    <td style="padding: 1rem; border-bottom: 1px solid var(--glass-border); color: var(--secondary); text-align: right;">+$${parseFloat(p.amount).toLocaleString()}</td>
                                </tr>
                            `;
                        }).join('')}
                    </table>`
                }
            </div>
        `;
    }

    renderClients(container) {
        container.innerHTML = `
            <header>
                <h1>Gestión de Clientes</h1>
                <button class="btn btn-primary" onclick="app.showAddClientForm()">
                    <i data-lucide="user-plus"></i> Nuevo Cliente
                </button>
            </header>
            
            <div class="card">
                <table style="width: 100%; border-collapse: collapse; min-width: 800px;">
                    <thead>
                        <tr style="text-align: left; color: var(--text-muted); font-size: 0.875rem;">
                            <th style="padding: 1rem; border-bottom: 1px solid var(--glass-border);">Cliente</th>
                            <th style="padding: 1rem; border-bottom: 1px solid var(--glass-border);">Contacto</th>
                            <th style="padding: 1rem; border-bottom: 1px solid var(--glass-border);">Dirección</th>
                            <th style="padding: 1rem; border-bottom: 1px solid var(--glass-border);">Garante</th>
                            <th style="padding: 1rem; border-bottom: 1px solid var(--glass-border); text-align: center;">Estatus</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${this.state.clients.map(c => {
                            const activeLoans = this.state.loans.filter(l => l.clientId === c.id && l.status === 'active').length;
                            return `
                                <tr class="animate-fade">
                                    <td style="padding: 1rem; border-bottom: 1px solid var(--glass-border);">
                                        <div style="font-weight: 600;">${c.name}</div>
                                        <div style="font-size: 0.75rem; color: var(--text-muted);">Respaldo: ${c.contact_name || 'N/A'}</div>
                                    </td>
                                    <td style="padding: 1rem; border-bottom: 1px solid var(--glass-border); color: var(--text-muted);">${c.phone}</td>
                                    <td style="padding: 1rem; border-bottom: 1px solid var(--glass-border); font-size: 0.875rem;">${c.address || 'Sin dirección'}</td>
                                    <td style="padding: 1rem; border-bottom: 1px solid var(--glass-border);">
                                        <div style="font-size: 0.875rem;">${c.guarantor_name || '-'}</div>
                                        <div style="font-size: 0.7rem; color: var(--text-muted);">${c.guarantor_phone || ''}</div>
                                    </td>
                                    <td style="padding: 1rem; border-bottom: 1px solid var(--glass-border); text-align: center;">
                                        <span style="background: ${activeLoans > 0 ? 'rgba(99, 102, 241, 0.2)' : 'rgba(255,255,255,0.05)'}; 
                                                   color: ${activeLoans > 0 ? 'var(--primary)' : 'var(--text-muted)'}; 
                                                   padding: 4px 10px; border-radius: 20px; font-size: 0.75rem;">
                                            ${activeLoans} Activos
                                        </span>
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    showAddClientForm() {
        const formHtml = `
            <form id="client-form" onsubmit="event.preventDefault(); app.handleClientSubmit()">
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">Nombre Completo</label>
                        <input type="text" id="c-name" class="form-input" required placeholder="Ej: Juan Pérez">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Teléfono</label>
                        <input type="text" id="c-phone" class="form-input" required placeholder="809-555-0000">
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">Dirección Particular</label>
                    <textarea id="c-address" class="form-input" style="height: 60px;"></textarea>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">Garante (Opcional)</label>
                        <input type="text" id="c-guarantor-name" class="form-input" placeholder="Nombre del Garante">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Teléfono Garante</label>
                        <input type="text" id="c-guarantor-phone" class="form-input" placeholder="Contacto Garante">
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">Contacto Emergencia</label>
                        <input type="text" id="c-contact-name" class="form-input" placeholder="Nombre Referencia">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Teléfono Emergencia</label>
                        <input type="text" id="c-contact-phone" class="form-input" placeholder="Contacto Referencia">
                    </div>
                </div>
                <div class="btn-group">
                    <button type="button" class="btn btn-secondary" onclick="app.closeModal()">Cancelar</button>
                    <button type="submit" class="btn btn-primary">Guardar Cliente</button>
                </div>
            </form>
        `;
        this.showModal('Registrar Nuevo Cliente', formHtml);
    }

    handleClientSubmit() {
        const client = {
            name: document.getElementById('c-name').value,
            phone: document.getElementById('c-phone').value,
            address: document.getElementById('c-address').value,
            guarantor_name: document.getElementById('c-guarantor-name').value,
            guarantor_phone: document.getElementById('c-guarantor-phone').value,
            contact_name: document.getElementById('c-contact-name').value,
            contact_phone: document.getElementById('c-contact-phone').value,
        };
        this.addClient(client);
    }

    renderLoans(container) {
        container.innerHTML = `
            <header>
                <h1>Cartera de Préstamos</h1>
                <button class="btn btn-primary" onclick="app.showAddLoanForm()">
                    <i data-lucide="banknote"></i> Nuevo Préstamo
                </button>
            </header>
            
            <div class="grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 1.5rem;">
                ${this.state.loans.map(l => {
                    const client = this.state.clients.find(c => c.id === l.clientId);
                    const progress = ((l.totalAmount - l.balance) / l.totalAmount) * 100;
                    return `
                        <div class="card" style="padding: 1.75rem;">
                            <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 1.25rem;">
                                <div>
                                    <h3 style="font-size: 1.125rem; font-weight: 700;">${client ? client.name : 'Cliente Desconocido'}</h3>
                                    <p style="font-size: 0.75rem; color: var(--text-muted);">${new Date(l.createdAt).toLocaleDateString()}</p>
                                </div>
                                <span style="background: ${l.status === 'paid' ? '#10b981' : 'var(--primary)'}; 
                                             color: white; padding: 4px 12px; border-radius: 20px; font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">
                                    ${l.status === 'paid' ? 'Saldado' : 'Activo'}
                                </span>
                            </div>

                            <div style="display: flex; gap: 1rem; margin-bottom: 1.5rem;">
                                <div style="flex: 1; background: var(--glass-bg); padding: 0.75rem; border-radius: 12px; border: 1px solid var(--glass-border);">
                                    <div style="font-size: 0.7rem; color: var(--text-muted); margin-bottom: 4px;">Principal</div>
                                    <div style="font-weight: 700;">$${parseFloat(l.amount).toLocaleString()}</div>
                                </div>
                                <div style="flex: 1; background: var(--glass-bg); padding: 0.75rem; border-radius: 12px; border: 1px solid var(--glass-border);">
                                    <div style="font-size: 0.7rem; color: var(--text-muted); margin-bottom: 4px;">Total c/ Int</div>
                                    <div style="font-weight: 700; color: var(--secondary);">$${parseFloat(l.totalAmount).toLocaleString()}</div>
                                </div>
                            </div>

                            <div style="margin-bottom: 1.5rem;">
                                <div style="display: flex; justify-content: space-between; font-size: 0.875rem; margin-bottom: 0.5rem;">
                                    <span style="color: var(--text-muted);">Progreso de Pago</span>
                                    <span style="font-weight: 600;">${Math.round(progress)}%</span>
                                </div>
                                <div style="width: 100%; height: 8px; background: rgba(255,255,255,0.05); border-radius: 4px; overflow: hidden;">
                                    <div style="width: ${progress}%; height: 100%; background: linear-gradient(90deg, var(--primary), var(--secondary)); border-radius: 4px;"></div>
                                </div>
                            </div>

                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <div>
                                    <div style="font-size: 0.75rem; color: var(--text-muted);">Saldo Pendiente</div>
                                    <div style="font-size: 1.25rem; font-weight: 700; color: ${l.status === 'paid' ? '#10b981' : 'var(--text-main)'}">$${l.balance.toLocaleString()}</div>
                                </div>
                                ${l.status !== 'paid' ? 
                                    `<button class="btn btn-secondary" style="padding: 0.5rem 1rem;" onclick="app.showAddPaymentForm('${l.id}')">Recibir Pago</button>` : 
                                    `<div style="color: #10b981;"><i data-lucide="check-circle-2"></i></div>`
                                }
                            </div>
                        </div>
                    `;
                }).join('')}
                 ${this.state.loans.length === 0 ? '<div class="card" style="grid-column: 1/-1; text-align: center; padding: 4rem; color: var(--text-muted);"><i data-lucide="info" style="width: 48px; height: 48px; opacity: 0.2; margin-bottom: 1rem;"></i><br>No hay préstamos registrados en el sistema.</div>' : ''}
            </div>
        `;
    }

    showAddLoanForm() {
        if (this.state.clients.length === 0) return alert('Debe registrar al menos un cliente antes de crear un préstamo.');

        const formHtml = `
            <form id="loan-form" onsubmit="event.preventDefault(); app.handleLoanSubmit()">
                <div class="form-group">
                    <label class="form-label">Seleccionar Cliente</label>
                    <select id="l-client-id" class="form-input" required>
                        ${this.state.clients.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
                    </select>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">Monto a Prestar</label>
                        <input type="number" id="l-amount" class="form-input" required step="0.01" placeholder="0.00">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Tasa de Interés %</label>
                        <input type="number" id="l-interest" class="form-input" required step="0.1" placeholder="Ej: 20">
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">Monto Total a Cobrar (Autocalculado)</label>
                    <input type="text" id="l-total" class="form-input" readonly style="background: rgba(255,255,255,0.02); opacity: 0.6;">
                </div>
                <div class="btn-group">
                    <button type="button" class="btn btn-secondary" onclick="app.closeModal()">Cancelar</button>
                    <button type="submit" class="btn btn-primary">Desembolsar</button>
                </div>
            </form>
        `;
        this.showModal('Generar Nuevo Préstamo', formHtml);

        // Auto-calculate logic
        const amountInput = document.getElementById('l-amount');
        const interestInput = document.getElementById('l-interest');
        const totalInput = document.getElementById('l-total');

        const update = () => {
            const amt = parseFloat(amountInput.value) || 0;
            const int = parseFloat(interestInput.value) || 0;
            totalInput.value = (amt + (amt * int / 100)).toLocaleString();
        };

        amountInput.oninput = update;
        interestInput.oninput = update;
    }

    handleLoanSubmit() {
        const amount = parseFloat(document.getElementById('l-amount').value);
        const interest = parseFloat(document.getElementById('l-interest').value);
        const totalAmount = amount + (amount * interest / 100);
        
        this.addLoan({
            clientId: document.getElementById('l-client-id').value,
            amount: amount,
            interest: interest,
            totalAmount: totalAmount
        });
    }

    showAddPaymentForm(loanId) {
        const loan = this.state.loans.find(l => l.id === loanId);
        const client = this.state.clients.find(c => c.id === loan.clientId);

        const formHtml = `
            <form id="payment-form" onsubmit="event.preventDefault(); app.handlePaymentSubmit('${loanId}')">
                <div style="background: var(--glass-bg); padding: 1rem; border-radius: 12px; margin-bottom: 1.5rem; border: 1px solid var(--glass-border);">
                    <div style="font-size: 0.75rem; color: var(--text-muted);">Cliente: <b style="color: var(--text-main);">${client.name}</b></div>
                    <div style="font-size: 0.75rem; color: var(--text-muted);">Saldo Pendiente: <b style="color: var(--secondary);">$${loan.balance.toLocaleString()}</b></div>
                </div>
                <div class="form-group">
                    <label class="form-label">Monto del Abono</label>
                    <input type="number" id="p-amount" class="form-input" required step="0.01" max="${loan.balance}" placeholder="Ingrese monto a pagar">
                </div>
                <div class="btn-group">
                    <button type="button" class="btn btn-secondary" onclick="app.closeModal()">Cancelar</button>
                    <button type="submit" class="btn btn-primary">Procesar Cobro</button>
                </div>
            </form>
        `;
        this.showModal('Registrar Recibo de Cobro', formHtml);
    }

    handlePaymentSubmit(loanId) {
        const amount = document.getElementById('p-amount').value;
        this.addPayment({
            loanId: loanId,
            amount: amount
        });
    }

    renderPayments(container) {
        container.innerHTML = `
            <header>
                <h1>Historial de Recibos</h1>
            </header>
            <div class="card">
                <table style="width: 100%; border-collapse: collapse; min-width: 600px;">
                    <thead>
                        <tr style="text-align: left; color: var(--text-muted); font-size: 0.875rem;">
                            <th style="padding: 1rem; border-bottom: 1px solid var(--glass-border);">Fecha y Hora</th>
                            <th style="padding: 1rem; border-bottom: 1px solid var(--glass-border);">Cliente</th>
                            <th style="padding: 1rem; border-bottom: 1px solid var(--glass-border);">Monto Recibido</th>
                            <th style="padding: 1rem; border-bottom: 1px solid var(--glass-border); text-align: right;">No. Recibo</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${this.state.payments.sort((a,b) => new Date(b.date) - new Date(a.date)).map(p => {
                            const loan = this.state.loans.find(l => l.id === p.loanId);
                            const client = loan ? this.state.clients.find(c => c.id === loan.clientId) : null;
                            return `
                                <tr class="animate-fade">
                                    <td style="padding: 1rem; border-bottom: 1px solid var(--glass-border); font-size: 0.875rem;">${new Date(p.date).toLocaleString()}</td>
                                    <td style="padding: 1rem; border-bottom: 1px solid var(--glass-border); font-weight: 600;">${client ? client.name : 'Desc'}</td>
                                    <td style="padding: 1rem; border-bottom: 1px solid var(--glass-border); color: var(--secondary); font-weight: 700;">$${parseFloat(p.amount).toLocaleString()}</td>
                                    <td style="padding: 1rem; border-bottom: 1px solid var(--glass-border); color: var(--text-muted); text-align: right; font-family: monospace;">#${p.id.slice(-6)}</td>
                                </tr>
                            `;
                        }).join('')}
                        ${this.state.payments.length === 0 ? '<tr><td colspan="4" style="text-align: center; padding: 4rem; color: var(--text-muted);">Sin transacciones registradas.</td></tr>' : ''}
                    </tbody>
                </table>
            </div>
        `;
    }

    renderBilling(container) {
        const debtors = this.state.loans
            .filter(l => l.status === 'active')
            .map(l => {
                const client = this.state.clients.find(c => c.id === l.clientId);
                const creationDate = new Date(l.createdAt);
                const today = new Date();
                const diffTime = Math.abs(today - creationDate);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                
                let status = 'Vigente';
                let badgeClass = 'badge-vigente';
                
                if (diffDays > 60) {
                    status = 'En Legal';
                    badgeClass = 'badge-legal';
                } else if (diffDays > 30) {
                    status = 'Crítico';
                    badgeClass = 'badge-critical';
                } else if (diffDays > 15) {
                    status = 'Pendiente';
                    badgeClass = 'badge-pending';
                }

                return { ...l, client, diffDays, status, badgeClass };
            })
            .filter(d => {
                if (!this.state.searchQuery) return true;
                return d.client.name.toLowerCase().includes(this.state.searchQuery) ||
                       d.id.includes(this.state.searchQuery);
            });

        container.innerHTML = `
            <header>
                <div>
                    <h1 style="font-size: 2.5rem; font-weight: 800; tracking-tight: -0.05em;">Listado de Deudores</h1>
                    <p style="color: var(--text-muted);">Supervisión integral de carteras vencidas y compromisos pendientes.</p>
                </div>
            </header>

            <div class="search-container">
                <i data-lucide="search" style="color: var(--text-muted);"></i>
                <input type="text" class="search-input" placeholder="Buscar cliente, ID o número de contrato..." 
                       oninput="app.handleSearch(this.value)" value="${this.state.searchQuery}">
                <button class="btn btn-primary" style="border-radius: 999px;">Filtrar</button>
            </div>

            <div class="card" style="padding: 0; overflow: hidden; border-radius: 24px;">
                <div class="hidden md:grid grid-cols-12 px-6 py-4 bg-surface-container-high text-xs font-bold uppercase tracking-widest text-on-surface-variant" style="background: rgba(255,255,255,0.03); border-bottom: 1px solid var(--glass-border);">
                    <div class="col-span-12 md:col-span-5">Cliente</div>
                    <div class="col-span-12 md:col-span-3 text-right">Deuda Total</div>
                    <div class="col-span-12 md:col-span-2 text-center">Estado</div>
                    <div class="col-span-12 md:col-span-2"></div>
                </div>
                
                <div class="divide-y" style="display: flex; flex-direction: column;">
                    ${debtors.map(d => `
                        <div class="grid grid-cols-12 items-center px-6 py-6 hover:bg-white/5 transition-colors" style="border-bottom: 1px solid var(--glass-border);">
                            <div class="col-span-12 md:col-span-5 flex items-center gap-4">
                                <div class="w-12 h-12 rounded-xl flex items-center justify-center font-bold" style="background: var(--primary); color: white;">
                                    ${d.client.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                                </div>
                                <div>
                                    <h3 style="font-weight: 700; font-size: 1.125rem;">${d.client.name}</h3>
                                    <p style="font-size: 0.8rem; color: var(--text-muted);">ID: ${d.id.slice(-6)} • Préstamo Activo</p>
                                </div>
                            </div>
                            <div class="col-span-12 md:col-span-3 text-right">
                                <div style="font-weight: 800; font-size: 1.25rem; color: var(--primary);">$${d.balance.toLocaleString()}</div>
                                <p style="font-size: 0.65rem; color: #ba1a1a; font-weight: 700; text-transform: uppercase;">Mora: ${d.diffDays} días</p>
                            </div>
                            <div class="col-span-12 md:col-span-2 text-center">
                                <span class="badge ${d.badgeClass}">${d.status}</span>
                            </div>
                            <div class="col-span-12 md:col-span-2 text-right">
                                <button class="btn btn-secondary" style="font-size: 0.75rem; padding: 0.5rem 1rem;" onclick="app.setView('payments')">Ver Detalles</button>
                            </div>
                        </div>
                    `).join('')}
                    ${debtors.length === 0 ? '<div style="padding: 4rem; text-align: center; color: var(--text-muted);">No se encontraron deudores que coincidan con la búsqueda.</div>' : ''}
                </div>
            </div>
        `;
    }
}

const app = new PretamigoApp();
