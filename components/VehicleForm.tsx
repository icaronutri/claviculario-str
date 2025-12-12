import React, { useState, useEffect } from 'react';
import { VehicleType, VehicleStatus, Vehicle } from '../types';
import { dbService } from '../services/db';
import { X, Save, Pencil } from 'lucide-react';

interface VehicleFormProps {
  onClose: () => void;
  vehicleToEdit?: Vehicle; // Optional: if present, we are in Edit Mode
}

export const VehicleForm: React.FC<VehicleFormProps> = ({ onClose, vehicleToEdit }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    prefix: '',
    clavicularioNumber: '',
    name: '',
    type: VehicleType.CARRO,
    plate: '',
    originOrSector: '',
    observations: ''
  });

  // Load data if editing
  useEffect(() => {
    if (vehicleToEdit) {
      setFormData({
        prefix: vehicleToEdit.prefix,
        clavicularioNumber: vehicleToEdit.clavicularioNumber,
        name: vehicleToEdit.name,
        type: vehicleToEdit.type,
        plate: vehicleToEdit.plate,
        originOrSector: vehicleToEdit.originOrSector || '',
        observations: vehicleToEdit.observations
      });
    }
  }, [vehicleToEdit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (vehicleToEdit) {
        // Edit Mode
        await dbService.updateVehicleData(vehicleToEdit.id, {
            prefix: formData.prefix.toUpperCase(),
            clavicularioNumber: formData.clavicularioNumber.toUpperCase(),
            name: formData.name.toUpperCase(),
            type: formData.type,
            plate: formData.plate.toUpperCase(),
            originOrSector: formData.originOrSector.toUpperCase(),
            observations: formData.observations.toUpperCase()
        });
      } else {
        // Create Mode
        await dbService.addVehicle({
          prefix: formData.prefix.toUpperCase(),
          clavicularioNumber: formData.clavicularioNumber.toUpperCase(),
          name: formData.name.toUpperCase(),
          type: formData.type,
          plate: formData.plate.toUpperCase(),
          originOrSector: formData.originOrSector.toUpperCase(),
          observations: formData.observations.toUpperCase(),
          status: VehicleStatus.DISPONIVEL,
          keyOut: false,
          keyWith: '',
          lastExit: null,
          lastEntry: null
        });
      }
      onClose();
    } catch (err: any) {
      setError(err.message || 'ERRO AO SALVAR VIATURA.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden max-h-[90vh] overflow-y-auto">
        <div className="bg-slate-800 text-white p-4 flex justify-between items-center sticky top-0 z-10">
          <h2 className="text-xl font-bold flex items-center uppercase">
             {vehicleToEdit ? <Pencil className="mr-2" size={20}/> : null}
             {vehicleToEdit ? 'EDITAR VIATURA' : 'CADASTRAR NOVA VIATURA'}
          </h2>
          <button onClick={onClose} className="hover:bg-slate-700 p-1 rounded-full transition-colors">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 border-l-4 border-red-500 p-3 text-red-700 text-sm uppercase">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 uppercase">Nº CLAVICULÁRIO *</label>
              <input
                required
                type="text"
                placeholder="EX: 01"
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border uppercase"
                value={formData.clavicularioNumber}
                onChange={e => setFormData({ ...formData, clavicularioNumber: e.target.value.toUpperCase() })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 uppercase">PREFIXO *</label>
              <input
                required
                type="text"
                placeholder="EX: VP-1234"
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border uppercase"
                value={formData.prefix}
                onChange={e => setFormData({ ...formData, prefix: e.target.value.toUpperCase() })}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 uppercase">NOME/MODELO *</label>
            <input
              required
              type="text"
              placeholder="EX: CHEVROLET S10"
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border uppercase"
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value.toUpperCase() })}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 uppercase">TIPO *</label>
              <select
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border uppercase"
                value={formData.type}
                onChange={e => setFormData({ ...formData, type: e.target.value as VehicleType })}
              >
                {Object.values(VehicleType).map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 uppercase">PLACA</label>
              <input
                type="text"
                placeholder="ABC-1234"
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border uppercase"
                value={formData.plate}
                onChange={e => setFormData({ ...formData, plate: e.target.value.toUpperCase() })}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 uppercase">ORIGEM / SETOR PROPRIETÁRIO</label>
            <input
              type="text"
              placeholder="EX: 3º BPM OU SETOR DE OBRAS"
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border uppercase"
              value={formData.originOrSector}
              onChange={e => setFormData({ ...formData, originOrSector: e.target.value.toUpperCase() })}
            />
            <p className="text-xs text-gray-500 mt-1 uppercase">PREENCHA SE A VIATURA FOR DE OUTRA UNIDADE E PRECISAR SER DEVOLVIDA.</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 uppercase">OBSERVAÇÕES</label>
            <textarea
              rows={2}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border uppercase"
              value={formData.observations}
              onChange={e => setFormData({ ...formData, observations: e.target.value.toUpperCase() })}
            />
          </div>

          <div className="pt-4">
            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center items-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-500 disabled:opacity-50 uppercase"
            >
              {loading ? 'SALVANDO...' : (
                <>
                  <Save size={18} className="mr-2" />
                  {vehicleToEdit ? 'SALVAR ALTERAÇÕES' : 'CADASTRAR VIATURA'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};