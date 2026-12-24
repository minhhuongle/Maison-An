import { workspaceAttribute } from '../../dataAccess/prisma/workspaceStore';
import { emptyExperience, experienceNamespace } from '../../domain/entities/experience';

export const experienceState = () => workspaceAttribute(experienceNamespace, emptyExperience);
