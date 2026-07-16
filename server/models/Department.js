import logger from "../utils/logger.js";

import mongoose from 'mongoose';
import Employee from './Employee.js';
import Leave from './Leave.js';
import Salary from './Salary.js';
const departmentSchema = new mongoose.Schema({
    dep_name: {
        type: String,
        required: true,
        unique: true
    },
    description: {
        type: String,
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});
 
departmentSchema.index({ createdAt: 1 });
 
departmentSchema.pre("deleteOne", { document: true, query: false }, async function () {
    const departmentId = this._id;

    try {
        // Find all employees in this department
        const employees = await Employee.find({ department: departmentId });
        const empIds = employees.map(emp => emp._id);

        // Delete related records
        if (empIds.length > 0) {
            await Leave.deleteMany({ employeeId: { $in: empIds } });
            await Salary.deleteMany({ employeeId: { $in: empIds } });
        }

        // Delete employees
        await Employee.deleteMany({ department: departmentId });
    } catch (error) {
        logger.error("Department pre-delete middleware error:", error);
        throw error; // Throw error to prevent deletion
    }
});

const Department = mongoose.models.Department || mongoose.model("Department", departmentSchema);
export default Department;




