import logger from "../utils/logger.js";

import Department from "../models/Department.js";
// 1. GET ALL DEPARTMENTS
const getDepartments = async (req, res) => {
  try {
    const departments = await Department.find();
    return res.status(200).json({
      success: true,
      message: "Departments fetched successfully",
      departments,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Get departments server error",
      error: error.message,
    });
  }
};

// 2. ADD DEPARTMENT
const addDepartment = async (req, res) => {
  try {
    const { dep_name, description } = req.body;

    const newDep = new Department({
      dep_name,
      description,
    });

    await newDep.save();

    return res.status(200).json({
      success: true,
      message: "Department added successfully",
      department: newDep,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Add department server error",
      error: error.message,
    });
  }
};

// 3. GET SINGLE DEPARTMENT (EDIT)
const getDepartmentById = async (req, res) => {
  try {
    const { id } = req.params;

    const department = await Department.findById(id);

    return res.status(200).json({
      success: true,
      department,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Get department by id error",
      error: error.message,
    });
  }
};

// 4. UPDATE DEPARTMENT
const updateDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    const { dep_name, description } = req.body;

    const updatedDep = await Department.findByIdAndUpdate(
      id,
      { dep_name, description },
      { new: true }
    );

    return res.status(200).json({
      success: true,
      message: "Department updated successfully",
      department: updatedDep,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Update department server error",
      error: error.message,
    });
  }
};


// 5. DELETE DEPARTMENT
const deleteDepartment = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Department ID is required",
      });
    }

    const department = await Department.findById(id);

    if (!department) {
      return res.status(404).json({
        success: false,
        message: "Department not found",
      });
    }

    // Delete the department (middleware will handle cascading deletes)
    await department.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Department deleted successfully",
    });
  } catch (error) {
    logger.error("Delete Department Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete department",
      error: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
};


export {
  addDepartment,
  deleteDepartment,
  getDepartments,
  getDepartmentById,
  updateDepartment,
};





