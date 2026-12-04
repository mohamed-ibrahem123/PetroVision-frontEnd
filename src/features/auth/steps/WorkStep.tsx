import { useEffect } from 'react'
import { useFormContext, useFormState } from 'react-hook-form'
import { Alert } from '../../../components/ui/Alert'
import { IdCardIcon } from '../../../components/ui/icons'
import { SelectField } from '../../../components/ui/SelectField'
import { TextField } from '../../../components/ui/TextField'
import type { useDepartments } from '../hooks/useDepartments'
import { ROLE_OPTIONS } from '../roles'
import { LIMITS } from '../schemas/rules'
import type { SignupFormValues } from '../schemas/signupSchema'
import styles from './steps.module.css'

interface WorkStepProps {
  departments: ReturnType<typeof useDepartments>
}

export function WorkStep({ departments }: WorkStepProps) {
  const { register, control, getValues, setValue } = useFormContext<SignupFormValues>()
  // Subscribe here: the page does not re-render this step when only the errors change.
  const { errors } = useFormState({ control })
  const { status, departments: list, retry } = departments

  // A department saved in the draft may have been removed since: clear it instead of showing a blank select.
  useEffect(() => {
    if (status !== 'ready') return
    const selected = getValues('departmentId')
    if (selected && !list.some(d => String(d.id) === selected)) setValue('departmentId', '')
  }, [status, list, getValues, setValue])

  const placeholder = status === 'loading' ? 'Loading departments…' : list.length ? 'Select your department' : 'No departments available'

  return (
    <div className={styles.fields}>
      <TextField
        id="employeeCode"
        label="Employee ID"
        icon={<IdCardIcon />}
        placeholder="e.g. EMP-1001"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={LIMITS.employeeCodeMax}
        required
        hint="The ID on your company badge. You will use it to sign in."
        error={errors.employeeCode?.message}
        {...register('employeeCode')}
      />
      <SelectField
        id="role"
        label="Role"
        placeholder="Select your role"
        options={ROLE_OPTIONS}
        required
        hint="Managers are approved by the facility owner, agents by their department manager."
        error={errors.role?.message}
        {...register('role')}
      />
      <SelectField
        id="departmentId"
        label="Department"
        placeholder={placeholder}
        options={list.map(d => ({ value: String(d.id), label: d.name }))}
        disabled={status !== 'ready' || list.length === 0}
        required
        error={errors.departmentId?.message}
        {...register('departmentId')}
      />
      {status === 'error' && (
        <Alert actionLabel="Try again" onAction={retry}>
          We could not load the departments. {departments.status === 'error' && departments.message}
        </Alert>
      )}
      {status === 'ready' && list.length === 0 && (
        <Alert tone="warning">No departments are set up yet. Contact your facility administrator.</Alert>
      )}
    </div>
  )
}
