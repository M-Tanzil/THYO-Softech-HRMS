
import prisma from "../config/prisma.js";

const normalizeRole = (role) =>
  String(role).trim().toUpperCase().replace(/[_-]/g, " ");

/**
 * Load the user's current account status, roles and employee scope
 * directly from the database.
 *
 * Use after authenticate.
 */
export const loadAccessContext = async (req, res, next) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        email: true,
        isActive: true,
        userRoles: {
          select: {
            role: {
              select: { name: true },
            },
          },
        },
        employee: {
          select: {
            id: true,
            companyId: true,
            branchId: true,
          },
        },
      },
    });

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: "Your account is inactive or no longer exists",
      });
    }

    const roles = user.userRoles.map(({ role }) =>
      normalizeRole(role.name)
    );

    req.user = {
      ...req.user,
      id: user.id,
      userId: user.id,
      email: user.email,
      roles,
      employeeId: user.employee?.id ?? null,
      companyId: user.employee?.companyId ?? null,
      branchId: user.employee?.branchId ?? null,
    };

    next();
  } catch (error) {
    console.error("Access context error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify account permissions",
    });
  }
};

/**
 * Require an employee record before accessing employee-scoped resources.
 */
export const requireEmployeeContext = (req, res, next) => {
  if (!req.user?.employeeId || !req.user?.companyId || !req.user?.branchId) {
    return res.status(403).json({
      success: false,
      message: "Your account is not linked to a valid employee and branch",
    });
  }

  next();
};
